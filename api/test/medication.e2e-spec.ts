import "reflect-metadata";
import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ValidationPipe, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import bcrypt from "bcrypt";

// These tests start the whole Nest app and send real HTTP requests through
// routing, guards, validation, and services. Only the database is replaced
// by a fake, so no real database is needed and the results never change.

const PASSWORD = "e2e-password-123";

const prisma = {
  user: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  patient: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  prescription: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  doseRecord: { create: vi.fn(), findUnique: vi.fn() },
  $connect: vi.fn(),
  $disconnect: vi.fn(),
};

const resettable = [prisma.patient, prisma.prescription, prisma.doseRecord];

function resetDatabaseFake() {
  for (const group of resettable) {
    for (const fn of Object.values(group)) fn.mockReset();
  }
}

describe("Medication tracker API (e2e)", () => {
  let app: INestApplication;
  let nurseToken: string;
  let adminToken: string;

  beforeAll(async () => {
    // Fix the clock so dose windows do not depend on when the tests run.
    // 05:00 UTC is 08:00 in Nairobi on 2026-12-02. The morning window is open.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-02T05:00:00Z"));

    process.env.JWT_SECRET ??= "e2e-test-secret";

    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    const users = [
      { id: 5, email: "nurse@hospital.test", name: "Amina Otieno", role: "NURSE", passwordHash },
      { id: 1, email: "admin@hospital.test", name: "Charge Nurse", role: "ADMIN", passwordHash },
    ];
    const findUser = async ({ where }: { where: { email?: string; id?: number } }) =>
      users.find((user) => user.email === where.email || user.id === where.id) ?? null;
    prisma.user.findUnique.mockImplementation(findUser);
    prisma.user.findFirst.mockImplementation(findUser);

    const { AppModule } = await import("../src/app.module.js");
    const { PrismaService } = await import("../src/prisma/prisma.service.js");

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    const login = async (email: string) => {
      const response = await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email, password: PASSWORD });
      return response.body.accessToken as string;
    };
    nurseToken = await login("nurse@hospital.test");
    adminToken = await login("admin@hospital.test");
  });

  afterAll(async () => {
    await app?.close();
    vi.useRealTimers();
  });

  beforeEach(() => {
    resetDatabaseFake();
  });

  const asNurse = () => ({ Authorization: `Bearer ${nurseToken}` });
  const asAdmin = () => ({ Authorization: `Bearer ${adminToken}` });

  describe("login and tokens", () => {
    it("gives both test users a token", () => {
      expect(nurseToken).toBeTruthy();
      expect(adminToken).toBeTruthy();
    });

    it("rejects a wrong password with 401", async () => {
      await request(app.getHttpServer())
        .post("/auth/login")
        .send({ email: "nurse@hospital.test", password: "wrong-password" })
        .expect(401);
    });

    it("rejects a request with no token with 401", async () => {
      await request(app.getHttpServer()).get("/patients").expect(401);
    });

    it("rejects a made up token with 401", async () => {
      await request(app.getHttpServer())
        .get("/patients")
        .set("Authorization", "Bearer not-a-real-token")
        .expect(401);
    });
  });

  describe("role checks", () => {
    it("blocks a nurse from creating a patient and never touches the database", async () => {
      await request(app.getHttpServer())
        .post("/admin/patients")
        .set(asNurse())
        .send({ name: "Test", recordNumber: "MRN-9", ward: "Ward A", bed: "A9" })
        .expect(403);

      expect(prisma.patient.create).not.toHaveBeenCalled();
    });

    it("blocks a nurse from prescribing", async () => {
      await request(app.getHttpServer())
        .post("/admin/patients/1/prescriptions")
        .set(asNurse())
        .send({ medicationName: "Zinc", dosage: "20 mg", slots: ["MORNING"] })
        .expect(403);

      expect(prisma.prescription.create).not.toHaveBeenCalled();
    });

    it("blocks a nurse from the missed dose alerts board", async () => {
      await request(app.getHttpServer()).get("/admin/missed-doses").set(asNurse()).expect(403);
    });

    it("blocks a nurse from assigning nurses", async () => {
      await request(app.getHttpServer())
        .patch("/admin/patients/1/nurses")
        .set(asNurse())
        .send({ nurseIds: [5] })
        .expect(403);
    });

    it("lets an admin reach the alerts board", async () => {
      prisma.patient.findMany.mockResolvedValue([]);

      const response = await request(app.getHttpServer())
        .get("/admin/missed-doses")
        .set(asAdmin())
        .expect(200);

      expect(response.body).toEqual({ date: "2026-12-02", total: 0, alerts: [] });
    });
  });

  describe("validation", () => {
    it("rejects a patient with a badly formed record number", async () => {
      const response = await request(app.getHttpServer())
        .post("/admin/patients")
        .set(asAdmin())
        .send({ name: "Test", recordNumber: "bad number", ward: "Ward A", bed: "A9" })
        .expect(400);

      expect(JSON.stringify(response.body)).toContain("recordNumber");
      expect(prisma.patient.create).not.toHaveBeenCalled();
    });

    it("rejects a prescription with no slots or a made up slot", async () => {
      const send = (slots: string[]) =>
        request(app.getHttpServer())
          .post("/admin/patients/1/prescriptions")
          .set(asAdmin())
          .send({ medicationName: "Zinc", dosage: "20 mg", slots });

      await send([]).expect(400);
      await send(["NIGHT"]).expect(400);
    });

    it("rejects a dose request with a bad slot or no prescription", async () => {
      await request(app.getHttpServer())
        .post("/doses")
        .set(asNurse())
        .send({ prescriptionId: 10, slot: "NIGHT" })
        .expect(400);
      await request(app.getHttpServer()).post("/doses").set(asNurse()).send({ slot: "MORNING" }).expect(400);
    });

    it("rejects a schedule date that does not exist", async () => {
      await request(app.getHttpServer())
        .get("/doses/schedule?date=2026-13-45")
        .set(asNurse())
        .expect(400);
    });

    it("rejects a non numeric patient id", async () => {
      await request(app.getHttpServer()).get("/patients/abc").set(asAdmin()).expect(400);
    });
  });

  describe("patient access", () => {
    it("answers 404 for a patient the nurse is not assigned to", async () => {
      prisma.patient.findFirst.mockResolvedValue(null);

      await request(app.getHttpServer()).get("/patients/9").set(asNurse()).expect(404);

      expect(prisma.patient.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 9, nurses: { some: { id: 5 } } } }),
      );
    });

    it("lists only the nurse's patients", async () => {
      prisma.patient.findMany.mockResolvedValue([]);
      prisma.patient.count.mockResolvedValue(0);

      const response = await request(app.getHttpServer()).get("/patients").set(asNurse()).expect(200);

      expect(response.body.meta.total).toBe(0);
      expect(prisma.patient.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { nurses: { some: { id: 5 } } } }),
      );
    });

    it("answers 409 when the record number is already used", async () => {
      prisma.patient.create.mockRejectedValue({ code: "P2002" });

      await request(app.getHttpServer())
        .post("/admin/patients")
        .set(asAdmin())
        .send({ name: "Test", recordNumber: "MRN-1001", ward: "Ward A", bed: "A1" })
        .expect(409);
    });

    it("answers 409 for a second active prescription of the same medicine", async () => {
      prisma.patient.findUnique.mockResolvedValue({ id: 1, name: "Grace Wanjiru" });
      prisma.prescription.findFirst.mockResolvedValue({ medicationName: "Zinc" });

      await request(app.getHttpServer())
        .post("/admin/patients/1/prescriptions")
        .set(asAdmin())
        .send({ medicationName: "zinc", dosage: "20 mg", slots: ["MORNING"] })
        .expect(409);
    });
  });

  describe("recording doses", () => {
    const prescription = (overrides: Record<string, unknown> = {}) => ({
      id: 10,
      patientId: 1,
      medicationName: "Metformin",
      dosage: "500 mg",
      instructions: null,
      slots: ["MORNING", "AFTERNOON", "EVENING"],
      startDate: "2026-12-01",
      endDate: null,
      active: true,
      doseRecords: [],
      ...overrides,
    });

    it("records a due dose and takes the nurse from the token, not the body", async () => {
      prisma.prescription.findFirst.mockResolvedValue(prescription());
      prisma.doseRecord.create.mockResolvedValue({ id: 1, slot: "MORNING", recordedBy: { name: "Amina Otieno" } });

      const response = await request(app.getHttpServer())
        .post("/doses")
        .set(asNurse())
        .send({ prescriptionId: 10, slot: "MORNING", recordedById: 999 })
        .expect(201);

      expect(response.body.late).toBe(false);
      expect(prisma.doseRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ recordedById: 5, date: "2026-12-02", slot: "MORNING" }),
        }),
      );
    });

    it("answers 404 when the prescription belongs to a patient the nurse does not look after", async () => {
      prisma.prescription.findFirst.mockResolvedValue(null);

      await request(app.getHttpServer())
        .post("/doses")
        .set(asNurse())
        .send({ prescriptionId: 10, slot: "MORNING" })
        .expect(404);

      expect(prisma.doseRecord.create).not.toHaveBeenCalled();
    });

    it("answers 409 and names the nurse when the dose was already given", async () => {
      prisma.prescription.findFirst.mockResolvedValue(prescription({ doseRecords: [{ slot: "MORNING" }] }));
      prisma.doseRecord.findUnique.mockResolvedValue({
        recordedAt: new Date("2026-12-02T04:30:00Z"),
        recordedBy: { name: "Brian Mwangi" },
      });

      const response = await request(app.getHttpServer())
        .post("/doses")
        .set(asNurse())
        .send({ prescriptionId: 10, slot: "MORNING" })
        .expect(409);

      expect(response.body.message).toContain("already given at 07:30 by Brian Mwangi");
      expect(prisma.doseRecord.create).not.toHaveBeenCalled();
    });

    it("answers 409 when two nurses record the same dose at the same moment", async () => {
      prisma.prescription.findFirst.mockResolvedValue(prescription());
      prisma.doseRecord.create.mockRejectedValue({ code: "P2002" });
      prisma.doseRecord.findUnique.mockResolvedValue({
        recordedAt: new Date("2026-12-02T05:00:00Z"),
        recordedBy: { name: "Brian Mwangi" },
      });

      await request(app.getHttpServer())
        .post("/doses")
        .set(asNurse())
        .send({ prescriptionId: 10, slot: "MORNING" })
        .expect(409);
    });

    it("answers 409 for a dose before its window opens", async () => {
      prisma.prescription.findFirst.mockResolvedValue(prescription());

      const response = await request(app.getHttpServer())
        .post("/doses")
        .set(asNurse())
        .send({ prescriptionId: 10, slot: "EVENING" })
        .expect(409);

      expect(response.body.message).toContain("Too early");
    });

    it("answers 400 for a slot the prescription does not use", async () => {
      prisma.prescription.findFirst.mockResolvedValue(prescription({ slots: ["EVENING"] }));

      await request(app.getHttpServer())
        .post("/doses")
        .set(asNurse())
        .send({ prescriptionId: 10, slot: "MORNING" })
        .expect(400);
    });
  });

  describe("schedule", () => {
    it("shows pending and due doses for today with a summary", async () => {
      prisma.patient.findMany.mockResolvedValue([
        {
          id: 1,
          name: "Grace Wanjiru",
          recordNumber: "MRN-1001",
          ward: "Ward A",
          bed: "A1",
          prescriptions: [
            {
              id: 10,
              medicationName: "Metformin",
              dosage: "500 mg",
              instructions: null,
              slots: ["MORNING", "EVENING"],
              startDate: "2026-12-01",
              endDate: null,
              active: true,
              doseRecords: [],
            },
          ],
        },
      ]);

      const response = await request(app.getHttpServer()).get("/doses/schedule").set(asNurse()).expect(200);

      expect(response.body.date).toBe("2026-12-02");
      expect(response.body.summary).toEqual({
        total: 2,
        administered: 0,
        due: 1,
        pending: 1,
        missed: 0,
      });
      expect(response.body.patients[0].doses.map((dose: { state: string }) => dose.state)).toEqual([
        "DUE",
        "PENDING",
      ]);
    });
  });
});
