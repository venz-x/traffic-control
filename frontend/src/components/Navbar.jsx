import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LogOut } from "lucide-react";
import Logo from "./Logo";
import { APP_NAME } from "../config";
import { useAuthStore } from "../store/useAuthStore";
import { useUiStore } from "../store/useUiStore";

const LINKS = [
    { label: "Intersections", view: "live" },
    { label: "Density", view: "density" },
    { label: "Override", view: "override" },
    { label: "Alerts", view: "alerts" },
];

export default function Navbar() {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const user = useAuthStore((s) => s.user);
    const signOut = useAuthStore((s) => s.signOut);
    const setDashboardView = useUiStore((s) => s.setDashboardView);

    const goToView = (view) => {
        setDashboardView(view);
        if (pathname === "/") {
            document
                .getElementById("dashboard")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
        } else {
            navigate("/#dashboard");
        }
    };

    return (
        <motion.header
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="fixed top-3 z-50 w-[min(1204px,calc(100%-24px))] inset-x-0 mx-auto">
            <nav
                aria-label="Primary"
                className="grid h-[74px] grid-cols-[1fr_auto_1fr] items-center rounded-2xl border border-white/[0.08] bg-[rgba(14,15,19,0.62)] px-6 shadow-[0_10px_40px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl">
                <Link
                    to="/"
                    className="flex items-center gap-2.5 justify-self-start"
                    aria-label={`${APP_NAME} home`}>
                    <Logo size={30} />
                    <span className="text-[17px] font-semibold tracking-tight">
                        {APP_NAME}
                    </span>
                </Link>

                <ul className="hidden items-center gap-1 md:flex">
                    {LINKS.map((l) => (
                        <li key={l.view}>
                            <button
                                type="button"
                                onClick={() => goToView(l.view)}
                                className="rounded-lg px-3.5 py-2 text-[15px] font-medium text-[#B4B9C2] transition-colors hover:text-white">
                                {l.label}
                            </button>
                        </li>
                    ))}
                </ul>

                <div className="col-start-3 flex items-center gap-2 justify-self-end md:gap-3">
                    {user ? (
                        <>
                            <span
                                className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-xs font-semibold sm:flex"
                                title={user.email}>
                                {user.name.slice(0, 1).toUpperCase()}
                            </span>
                            <button
                                type="button"
                                onClick={signOut}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3.5 text-sm font-medium text-[#D5D8DE] transition-colors hover:bg-white/[0.06] hover:text-white">
                                <LogOut size={15} /> Sign out
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                to="/signin"
                                className="px-2 text-[15px] font-medium text-[#B4B9C2] transition-colors hover:text-white md:px-3">
                                Log in
                            </Link>
                            <Link
                                to="/signup"
                                className="inline-flex h-10 items-center rounded-[10px] bg-gradient-to-b from-white to-[#E4E6EA] px-4 text-sm font-semibold text-[#0B0C10] shadow-[inset_0_-1px_0_rgba(0,0,0,0.12),0_0_0_1px_rgba(255,255,255,0.3),0_4px_18px_rgba(255,255,255,0.08)] transition-transform hover:scale-[1.03] active:scale-[0.98]">
                                Sign up
                            </Link>
                        </>
                    )}
                </div>
            </nav>
        </motion.header>
    );
}
