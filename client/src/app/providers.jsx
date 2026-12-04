"use client";

import { usePathname } from "next/navigation";
import { Toaster } from "react-hot-toast";
import Navbar from "@/components/Navbar";
import Background from "@/components/Background";
import QueryProvider from "@/providers/QueryProvider";
import { AuthProvider } from "@/features/auth/context/AuthContext";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import { StorePageProvider } from "@/features/store/context/storePageContext";
import { LanguageProvider } from "@/i18n/LanguageContext";
import SwipeToCloseToast from "@/components/SwipeToCloseToast";
import OfflineSyncBanner from "@/components/OfflineSyncBanner";
import DesktopUpdateBanner from "@/components/DesktopUpdateBanner";
import { FloatingChatBot } from "@/features/aiDashboard/components";

export default function Providers({ children }) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname === "/signUp";
  const isBillingPage = pathname?.endsWith("/billing");
  const isStorePage = pathname?.startsWith("/storeDashboard/");
  const isDedicatedChatPage = pathname === "/chat" || pathname?.startsWith("/chat/") || pathname?.startsWith("/chat?");
  const showNavbar = !isAuthPage && !isBillingPage && !isStorePage;

  return (
    <QueryProvider>
      <AuthProvider>
        <WorkspaceProvider>
          <LanguageProvider>
            <StorePageProvider>
              <Background />
              {showNavbar && <Navbar />}
              <div
                className={`relative min-h-screen ${showNavbar ? "pt-20" : ""}`}
                style={
                  showNavbar
                    ? {
                        WebkitMaskImage:
                          "linear-gradient(to bottom, transparent 0px, transparent 50px, black 80px)",
                        maskImage:
                          "linear-gradient(to bottom, transparent 0px, transparent 50px, black 80px)",
                      }
                    : {}
                }
              >
                {children}
              </div>
              {/* Floating AI Chatbot & Voice Assistant Widget (hidden on full chat page) */}
              {!isDedicatedChatPage && <FloatingChatBot />}
              {/* Offline / Cloud Sync Status Pill */}
              <OfflineSyncBanner />
              {/* In-App Desktop Auto-Update Banner */}
              <DesktopUpdateBanner />
              {/* Toast Notifications */}
              <Toaster
                position="bottom-right"
                reverseOrder={false}
                gutter={8}
                containerClassName="z-50"
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: "#fff",
                    color: "#0f172a",
                    fontWeight: "600",
                    fontSize: "14px",
                    border: "1px border-slate-200",
                    boxShadow:
                      "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                    borderRadius: "12px",
                    zIndex: 9999,
                  },
                }}
              >
                {(t) => (
                  <SwipeToCloseToast t={t}>
                    {({ icon, message }) => (
                      <>
                        {icon}
                        <div className="flex-1 px-1">{message}</div>
                      </>
                    )}
                  </SwipeToCloseToast>
                )}
              </Toaster>
            </StorePageProvider>
          </LanguageProvider>
        </WorkspaceProvider>
      </AuthProvider>
    </QueryProvider>
  );
}
