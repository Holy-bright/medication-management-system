import "dotenv/config";
import dns from "node:dns";
import net from "node:net";
import bcrypt from "bcrypt";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { DoseSlot, Role } from "../src/generated/prisma/enums.js";

// Same network fixes as main.ts, so seeding does not time out.
dns.setDefaultResultOrder("ipv4first");
net.setDefaultAutoSelectFamily(false);

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Demo data only. Every name and dose here is made up and is not medical advice.
const MORNING = DoseSlot.MORNING;
const AFTERNOON = DoseSlot.AFTERNOON;
const EVENING = DoseSlot.EVENING;

const PATIENTS = [
  {
    recordNumber: "MRN-1001",
    name: "Grace Wanjiru",
    ward: "Ward A",
    bed: "A1",
    nurse: 0,
    prescriptions: [
      { medicationName: "Metformin", dosage: "500 mg", instructions: "Give with food", slots: [MORNING, EVENING] },
      { medicationName: "Amlodipine", dosage: "5 mg", slots: [MORNING] },
    ],
  },
  {
    recordNumber: "MRN-1002",
    name: "Peter Kamau",
    ward: "Ward A",
    bed: "A2",
    nurse: 0,
    prescriptions: [
      { medicationName: "Amoxicillin", dosage: "500 mg", slots: [MORNING, AFTERNOON, EVENING] },
      { medicationName: "Paracetamol", dosage: "1 g", instructions: "Only if fever", slots: [AFTERNOON] },
    ],
  },
  {
    recordNumber: "MRN-1003",
    name: "Fatuma Hassan",
    ward: "Ward A",
    bed: "A3",
    nurse: 0,
    prescriptions: [
      { medicationName: "Omeprazole", dosage: "20 mg", instructions: "Before breakfast", slots: [MORNING] },
    ],
  },
  {
    recordNumber: "MRN-2001",
    name: "Samuel Odhiambo",
    ward: "Ward B",
    bed: "B1",
    nurse: 1,
    prescriptions: [
      { medicationName: "Atorvastatin", dosage: "20 mg", slots: [EVENING] },
      { medicationName: "Aspirin", dosage: "75 mg", slots: [MORNING] },
    ],
  },
  {
    recordNumber: "MRN-2002",
    name: "Mary Achieng",
    ward: "Ward B",
    bed: "B2",
    nurse: 1,
    prescriptions: [
      { medicationName: "Salbutamol", dosage: "2 puffs", slots: [MORNING, AFTERNOON, EVENING] },
    ],
  },
  {
    recordNumber: "MRN-2003",
    name: "John Mutiso",
    ward: "Ward B",
    bed: "B3",
    nurse: 1,
    prescriptions: [
      { medicationName: "Metformin", dosage: "850 mg", slots: [MORNING, EVENING] },
      { medicationName: "Lisinopril", dosage: "10 mg", slots: [MORNING] },
    ],
  },
];

async function upsertUser(email: string, name: string, password: string, role: Role) {
  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role },
    create: { email, name, passwordHash, role },
  });
}

async function main() {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    throw new Error("Set ADMIN_PASSWORD in api/.env before seeding");
  }

  await upsertUser("admin@hospital.test", "Charge Nurse Admin", adminPassword, Role.ADMIN);
  const nurses = [
    await upsertUser("nurse1@hospital.test", "Amina Otieno", "nurse12345", Role.NURSE),
    await upsertUser("nurse2@hospital.test", "Brian Mwangi", "nurse12345", Role.NURSE),
  ];

  const today = new Date().toISOString().slice(0, 10);

  for (const entry of PATIENTS) {
    const nurse = nurses[entry.nurse];
    const patient = await prisma.patient.upsert({
      where: { recordNumber: entry.recordNumber },
      update: {
        name: entry.name,
        ward: entry.ward,
        bed: entry.bed,
        nurses: { set: [{ id: nurse.id }] },
      },
      create: {
        recordNumber: entry.recordNumber,
        name: entry.name,
        ward: entry.ward,
        bed: entry.bed,
        nurses: { connect: [{ id: nurse.id }] },
      },
    });

    // Reseeding resets prescriptions and their dose records. Use it for development only.
    await prisma.prescription.deleteMany({ where: { patientId: patient.id } });
    await prisma.prescription.createMany({
      data: entry.prescriptions.map((rx) => ({
        patientId: patient.id,
        startDate: today,
        ...rx,
      })),
    });
  }

  console.log(`Seeded 3 users and ${PATIENTS.length} patients`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
