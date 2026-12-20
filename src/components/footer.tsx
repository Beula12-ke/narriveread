import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="mt-20 border-t bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <p className="text-lg font-semibold">Narriva Read</p>
            <p className="mt-1 text-sm text-muted-foreground">
              African stories. Your books. In audio.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Explore</p>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              <li>
                <Link to="/explore" className="link-anim">
                  Browse books
                </Link>
              </li>
              <li>
                <Link to="/authors" className="link-anim">
                  Authors
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="link-anim">
                  Pricing
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="link-anim">
                  How it works
                </Link>
              </li>
              <li>
                <Link to="/help" className="link-anim">
                  Help & FAQ
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Company</p>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              <li>
                <Link to="/contact" className="link-anim">
                  Contact
                </Link>
              </li>
              <li>
                <Link to="/terms" className="link-anim">
                  Terms
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="link-anim">
                  Privacy
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <p className="mt-10 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} Narriva Read. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
