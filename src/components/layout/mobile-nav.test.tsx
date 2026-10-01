import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import messages from "../../../messages/en.json";

const { featuresMock } = vi.hoisted(() => ({
  featuresMock: { partnerPortal: false, studentPortal: false },
}));

vi.mock("@/config/features", () => ({ features: featuresMock }));

// The real Link needs Next's router; the drawer only cares that it is a link.
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
  usePathname: () => "/",
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
}));

import { MobileNav } from "./mobile-nav";

const LINKS = [
  { id: "1", href: "/universities", label: "Universities", children: [] },
  {
    id: "2",
    href: "/courses",
    label: "Courses",
    children: [
      {
        id: "3",
        href: "/courses/engineering",
        label: "Engineering",
        children: [],
      },
    ],
  },
];

function renderDrawer(props: Partial<ComponentProps<typeof MobileNav>> = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <MobileNav
        links={LINKS}
        callUrl="tel:+919876543210"
        whatsAppUrl="https://wa.me/919876543210"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

async function open() {
  await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
}

afterEach(() => {
  featuresMock.partnerPortal = false;
});

describe("MobileNav", () => {
  it("starts closed, so the menu is not in the way", () => {
    renderDrawer();
    expect(
      screen.queryByRole("link", { name: "Universities" }),
    ).not.toBeInTheDocument();
  });

  it("opens from a button with a clear name", async () => {
    renderDrawer();
    await open();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Universities" })).toHaveAttribute(
      "href",
      "/universities",
    );
  });

  it("shows submenu links too, so nothing is unreachable on a phone", async () => {
    renderDrawer();
    await open();

    expect(screen.getByRole("link", { name: "Engineering" })).toHaveAttribute(
      "href",
      "/courses/engineering",
    );
  });

  it("closes again with Escape", async () => {
    renderDrawer();
    await open();
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes when a link is followed, so the drawer isn't left open behind the page", async () => {
    renderDrawer();
    await open();
    await userEvent.click(screen.getByRole("link", { name: "Universities" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("offers Call and WhatsApp when the client has provided numbers", async () => {
    renderDrawer();
    await open();

    expect(screen.getByRole("link", { name: /Call Now/ })).toHaveAttribute(
      "href",
      "tel:+919876543210",
    );
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute(
      "href",
      "https://wa.me/919876543210",
    );
  });

  it("leaves them out entirely when no number is set (TRUST-04)", async () => {
    renderDrawer({ callUrl: null, whatsAppUrl: null });
    await open();

    expect(
      screen.queryByRole("link", { name: /Call Now/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "WhatsApp" }),
    ).not.toBeInTheDocument();
  });

  it("hides Login and Join as Partner until the Partner module ships", async () => {
    renderDrawer();
    await open();

    expect(
      screen.queryByRole("link", { name: "Login" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Join as Partner" }),
    ).not.toBeInTheDocument();
  });

  it("shows them once the Partner module is switched on", async () => {
    featuresMock.partnerPortal = true;
    renderDrawer();
    await open();

    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(
      screen.getByRole("link", { name: "Join as Partner" }),
    ).toHaveAttribute("href", "/join-as-partner");
  });

  it("offers a signed-in student their dashboard instead of Login", async () => {
    featuresMock.partnerPortal = true;
    renderDrawer({ dashboardHref: "/hi/student" });
    await open();

    expect(screen.getByRole("link", { name: "My dashboard" })).toHaveAttribute(
      "href",
      "/hi/student",
    );
    expect(
      screen.queryByRole("link", { name: "Login" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Join as Partner" }),
    ).toBeInTheDocument();
  });

  it("leaves out Join as Partner for a partner or staff member", async () => {
    featuresMock.partnerPortal = true;
    renderDrawer({ dashboardHref: "/partner", showJoin: false });
    await open();

    expect(screen.getByRole("link", { name: "My dashboard" })).toHaveAttribute(
      "href",
      "/partner",
    );
    expect(
      screen.queryByRole("link", { name: "Join as Partner" }),
    ).not.toBeInTheDocument();
  });

  it("always offers every language", async () => {
    renderDrawer();
    await open();

    for (const name of ["English", "हिन्दी", "বাংলা", "ଓଡ଼ିଆ"]) {
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    }
  });
});
