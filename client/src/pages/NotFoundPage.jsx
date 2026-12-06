import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-slate-600">The page you asked for does not exist.</p>
      <Link to="/" className="mt-6 inline-block font-semibold text-teal-700 underline">
        Back to today's schedule
      </Link>
    </div>
  );
}
