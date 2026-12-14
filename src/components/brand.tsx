import { Link } from "@tanstack/react-router";
import { Headphones } from "lucide-react";

export function Brand() {
  return (
    <Link to="/" className="brand">
      <Headphones strokeWidth={1.8} aria-hidden="true" />
      <span>Narriva Read</span>
    </Link>
  );
}
