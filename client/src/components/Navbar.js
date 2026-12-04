"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useStorePageContext } from "@/features/store/context/storePageContext";
import PageLoader from "@/components/PageLoader";
import NotificationBell from "@/features/notification/components/NotificationBell";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { useTranslation } from "@/i18n/LanguageContext";
import { stripLocaleFromPath } from "@/i18n/config";

// App navigation items for authenticated users when browsing internal pages
const NAV_ITEMS_LOGGED_IN = [
  {
    label: "Dashboard",
    href: "/storeDashboard",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    label: "Copilot",
    href: "/chat",
    isAi: true,
    icon: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z",
  },
];

// Marketing navigation items for public/non-logged-in visitors
const NAV_ITEMS_PUBLIC = [
  {
    label: "Home",
    href: "/",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    label: "Features",
    href: "/features",
    icon: "M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z",
  },
  {
    label: "Pricing",
    href: "/pricing",
    icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  {
    label: "About",
    href: "/about",
    icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  {
    label: "Docs",
    href: "/documents",
    icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  },
  {
    label: "Desktop App",
    href: "/download",
    desktopHidden: true,
    icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
  },
];

const getUserInitials = (displayName) => {
  if (!displayName) return "U";
  return displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

export default function Navbar() {
  const rawPathname = usePathname();
  const pathname = useMemo(() => stripLocaleFromPath(rawPathname), [rawPathname]);
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [emailExpanded, setEmailExpanded] = useState(false);
  const [isElectron, setIsElectron] = useState(false);
  const [loaderMessage, setLoaderMessage] = useState("");
  const loaderTimerRef = useRef(null);
  const profileMenuRef = useRef(null);
  const { isAuthenticated, isLoading, isSubmitting, logout, user } = useAuth();
  const { isStorePage, toggleStoreSidebar } = useStorePageContext();

  useEffect(() => {
    setIsElectron(Boolean(typeof window !== "undefined" && window.desktop?.isElectron));
  }, []);

  const isMarketingPage =
    pathname === "/" ||
    pathname === "" ||
    pathname === "/pricing" ||
    pathname === "/about" ||
    pathname === "/features" ||
    pathname === "/documents" ||
    pathname === "/download";

  // Dynamic navigation items based on auth state and current page location
  const navItems = useMemo(() => {
    const filterDesktop = (items) =>
      isElectron ? items.filter((item) => !item.desktopHidden) : items;

    // 1. Non-logged-in visitors: Home, Features, Pricing, About, Docs, Desktop App
    if (!isAuthenticated) {
      return filterDesktop(NAV_ITEMS_PUBLIC);
    }

    // 2. Logged-in user on marketing pages: show marketing links along with Dashboard & Samvad
    if (isMarketingPage) {
      return filterDesktop([
        {
          label: "Home",
          href: "/",
          icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
        },
        {
          label: "Dashboard",
          href: "/storeDashboard",
          icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
        },
        {
          label: "Copilot",
          href: "/chat",
          isAi: true,
          icon: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
        },
        {
          label: "Features",
          href: "/features",
          icon: "M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z",
        },
        {
          label: "Pricing",
          href: "/pricing",
          icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
        },
        {
          label: "About",
          href: "/about",
          icon: "M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
        },
        {
          label: "Docs",
          href: "/documents",
          icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
        },
        {
          label: "Desktop App",
          href: "/download",
          desktopHidden: true,
          icon: "M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
        },
      ]);
    }

    // 3. Logged-in user on app pages: Dashboard, Samvad (Copilot), Settings
    return NAV_ITEMS_LOGGED_IN;
  }, [isAuthenticated, isMarketingPage, isElectron]);

  const getTranslatedLabel = (label) => {
    switch (label) {
      case "Dashboard":
        return t("navigation.dashboard") || "Dashboard";
      case "Copilot":
      case "Samvad":
        return t("navigation.copilot") || "Samvad";
      case "Settings":
        return t("navigation.settings") || "Settings";
      case "Home":
        return t("navigation.home") || "Home";
      case "Features":
        return t("navigation.features") || "Features";
      case "Pricing":
        return t("navigation.pricing") || "Pricing";
      case "About":
        return t("navigation.about") || "About";
      case "Docs":
        return t("navigation.docs") || "Docs";
      default:
        return label;
    }
  };

  const isItemActive = (item) => {
    if (item.href === "/") {
      return pathname === "/" || pathname === "";
    }
    return pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
  };

  const close = () => setMobileMenuOpen(false);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    if (profileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [profileMenuOpen]);

  // Handle hamburger click - always toggle global menu as per user request
  const handleHamburgerClick = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  // Handle logout with immediate loader
  const handleLogout = async () => {
    const startTime = Date.now();
    // Show mascot loader immediately on button click
    setLoaderMessage("Signing out of your session...");

    try {
      await logout();

      // Ensure the mascot loader displays gracefully for at least 1.2s
      const elapsed = Date.now() - startTime;
      const minDisplayMs = 1200;
      if (elapsed < minDisplayMs) {
        await new Promise((r) => setTimeout(r, minDisplayMs - elapsed));
      }

      setProfileMenuOpen(false);
      close();
    } finally {
      setLoaderMessage("");
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (loaderTimerRef.current) clearTimeout(loaderTimerRef.current);
    };
  }, []);

  return (
    <>
      {loaderMessage && <PageLoader message={loaderMessage} />}
      <nav className="fixed top-0 w-full z-50 px-4 md:px-6 pt-3 pb-0 pointer-events-none backdrop-blur-3xl">
        <div className="relative pointer-events-auto max-w-7xl mx-auto flex justify-between items-center bg-white/70 rounded-full px-5 md:px-8 py-0 border border-white/60 shadow-[0_2px_16px_rgba(0,0,0,0.08)]">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 cursor-pointer group"
          >
            <div className="w-12 h-12 md:w-14 md:h-14 transition-transform group-hover:scale-105 flex-shrink-0">
              <Image
                src="/images/logo/vyapar-sakha-version2-logo.svg"
                alt="Vyapar Sathi"
                width={256}
                height={256}
                priority
                className="w-full h-full object-contain"
              />
            </div>
          </Link>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-6 lg:gap-8 xl:gap-10">
            {navItems.map((item) => {
              const isActive = isItemActive(item);
              const translatedLabel = getTranslatedLabel(item.label);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`text-sm uppercase tracking-widest transition-all duration-300 relative py-1 flex items-center gap-1.5
                    ${
                      isActive
                        ? "text-blue-600 font-extrabold after:absolute after:bottom-[-4px] after:left-0 after:w-full after:h-[2.5px] after:bg-blue-600 after:rounded-full"
                        : "text-slate-600 font-bold hover:text-blue-600"
                    }`}
                >
                  <span>{translatedLabel}</span>
                  {item.isAi && (
                    <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-md bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-xs">
                      AI
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          {/* Desktop auth & language */}
          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher align="right" />
            {!isLoading && !isAuthenticated && (
              <>
                <Link
                  href="/login"
                  className="text-sm font-bold text-slate-500 hover:text-blue-600 transition-colors"
                >
                  {t("navigation.login")}
                </Link>
                <Link
                  href="/signUp"
                  className="btn-primary-yb py-2 px-5 md:px-6 text-sm shadow-sm"
                >
                  {t("navigation.getStarted")}
                </Link>
              </>
            )}

            {!isLoading && isAuthenticated && (
              <div ref={profileMenuRef} className="flex items-center gap-4 relative">
                {isStorePage && <NotificationBell />}
                <button
                  onClick={() => {
                    setProfileMenuOpen(!profileMenuOpen);
                    setEmailExpanded(false);
                  }}
                  className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-100 transition-colors"
                >
                  {user?.photoURL ? (
                    <Image
                      src={user.photoURL}
                      alt={user.displayName || "User"}
                      width={32}
                      height={32}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-400 to-blue-600 flex items-center justify-center text-xs font-bold text-white">
                      {getUserInitials(user?.displayName)}
                    </div>
                  )}
                </button>

                {profileMenuOpen && (
                  <div
                    className={`absolute right-0 top-full mt-3 ${emailExpanded ? "w-64" : "w-52"} bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-1.5 z-50 transition-all duration-300 animate-in fade-in zoom-in-95`}
                  >
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {user?.displayName || "User"}
                      </p>
                      <button
                        onClick={() => setEmailExpanded(!emailExpanded)}
                        className={`text-xs text-slate-500 text-left block w-full transition-all ${emailExpanded ? "whitespace-normal break-all" : "truncate"}`}
                        title={
                          emailExpanded
                            ? "Click to hide"
                            : "Click to show full email"
                        }
                      >
                        {user?.email}
                      </button>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/profile"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                      >
                        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <span>{t("navigation.profile")}</span>
                      </Link>
                      <Link
                        href="/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                      >
                        <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span>{t("navigation.platformSettings")}</span>
                      </Link>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        onClick={handleLogout}
                        disabled={isSubmitting}
                        aria-label="Logout"
                        className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors disabled:opacity-70"
                      >
                        <svg className="w-4 h-4 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        {t("navigation.logout")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Hamburger button (mobile) ── */}
          <button
            className="md:hidden relative w-10 h-10 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 transition-all duration-200 focus:outline-none"
            onClick={handleHamburgerClick}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {/* Three animated bars → X */}
            <span className="flex flex-col gap-[5px] w-5">
              <span
                className={`block h-[2px] rounded-full bg-slate-700 transition-all duration-300 origin-center ${mobileMenuOpen ? "rotate-45 translate-y-[7px]" : ""}`}
              />
              <span
                className={`block h-[2px] rounded-full bg-slate-700 transition-all duration-300 ${mobileMenuOpen ? "opacity-0 scale-x-0" : ""}`}
              />
              <span
                className={`block h-[2px] rounded-full bg-slate-700 transition-all duration-300 origin-center ${mobileMenuOpen ? "-rotate-45 -translate-y-[7px]" : ""}`}
              />
            </span>
          </button>
        </div>
      </nav>

      {/* ── Mobile Sidebar Drawer ── */}
      {/* Show global drawer everywhere as per user request */}
      <>
        {/* Backdrop */}
        <div
          onClick={close}
          className={`md:hidden fixed inset-0 z-[55] bg-slate-900/50 backdrop-blur-sm transition-opacity duration-300 ${mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        />

        {/* Slide-in panel from right */}
        <div
          className={`md:hidden fixed top-0 right-0 h-full w-[80vw] max-w-xs z-[60]
          bg-white
          shadow-2xl shadow-slate-900/20
          transition-transform duration-300 ease-in-out
          ${mobileMenuOpen ? "translate-x-0" : "translate-x-full"}`}
        >
          {/* Decorative glow blobs */}
          <div className="absolute top-0 right-0 w-40 h-40 bg-blue-100/60 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-20 left-0 w-32 h-32 bg-amber-100/40 rounded-full blur-3xl pointer-events-none" />

          <div className="relative flex flex-col h-full px-6 py-8 overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-gradient-to-tr from-amber-400 to-blue-600 rounded-xl flex items-center justify-center font-black text-white text-sm shadow-lg">
                  V
                </div>
                <span className="text-lg font-black text-slate-900 tracking-tight">
                  Vyapar<span className="text-amber-500">Sathi</span>
                </span>
              </div>

              {/* Close button */}
              <button
                onClick={close}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-all duration-200"
                aria-label="Close menu"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.5}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {/* Divider */}
            <div className="h-px bg-slate-100 mb-8" />

            {/* Nav links */}
            <nav className="flex flex-col gap-1 flex-1">
              {navItems.map((item) => {
                const isActive = isItemActive(item);
                const translatedLabel = getTranslatedLabel(item.label);

                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={close}
                    className={`flex items-center gap-3.5 px-4 py-3.5 rounded-2xl font-bold text-sm transition-all duration-200
                  ${
                    isActive
                      ? "bg-blue-50 text-blue-600 border border-blue-200"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                  >
                    <span
                      className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-200
                  ${isActive ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-500"}`}
                    >
                      <svg
                        className="w-4 h-4"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d={item.icon}
                        />
                      </svg>
                    </span>
                    <span className="tracking-wide uppercase text-xs font-black">
                      {translatedLabel}
                    </span>
                    {item.isAi && (
                      <span className="ml-1.5 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-md bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white shadow-xs">
                        AI
                      </span>
                    )}
                    {isActive && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-500" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Mobile Language Switcher */}
            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col gap-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Language
              </span>
              <LanguageSwitcher variant="pills" className="w-full justify-center" />
            </div>

            {/* Bottom auth section */}
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
              {!isLoading && !isAuthenticated && (
                <>
                  <Link
                    href="/login"
                    onClick={close}
                    className="flex items-center justify-center w-full py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
                  >
                    {t("navigation.login")}
                  </Link>
                  <Link
                    href="/signUp"
                    onClick={close}
                    className="flex items-center justify-center w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-blue-600 text-white font-black text-sm shadow-lg shadow-blue-500/20 hover:opacity-90 transition-opacity"
                  >
                    {t("navigation.getStarted")} →
                  </Link>
                </>
              )}

              {!isLoading && isAuthenticated && (
                <div className="space-y-3">
                  {/* User card */}
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                    {user?.photoURL ? (
                      <Image
                        src={user.photoURL}
                        alt={user.displayName || "User"}
                        width={40}
                        height={40}
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-200"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-400 to-blue-600 flex items-center justify-center text-sm font-black text-white flex-shrink-0">
                        {getUserInitials(user?.displayName)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-sm font-bold text-slate-900 truncate"
                        title={user?.displayName || "User"}
                      >
                        {user?.displayName || "User"}
                      </p>
                      <button
                        onClick={() => setEmailExpanded(!emailExpanded)}
                        className={`text-xs text-slate-500 text-left block w-full transition-all ${emailExpanded ? "whitespace-normal break-all font-medium" : "truncate"}`}
                        title={
                          emailExpanded
                            ? "Click to hide"
                            : "Click to show full email"
                        }
                      >
                        {user?.email}
                      </button>
                    </div>
                  </div>

                  {/* Quick Profile & Settings Links */}
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/profile"
                      onClick={close}
                      className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      <span>{t("navigation.profile")}</span>
                    </Link>
                    <Link
                      href="/settings"
                      onClick={close}
                      className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors"
                    >
                      <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span>{t("navigation.platformSettings")}</span>
                    </Link>
                  </div>

                  {/* Logout */}
                  <button
                    onClick={handleLogout}
                    disabled={isSubmitting}
                    aria-label="Logout"
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm font-bold hover:bg-red-500/20 transition-all disabled:opacity-50"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                      />
                    </svg>
                    {isSubmitting ? t("common.loading") : t("navigation.logout")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </>
    </>
  );
}
