import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import InstagramLink from "./InstagramLink";

afterEach(cleanup);
describe("official Instagram footer link", () => {
  it.each([["es", "Síguenos en Instagram"], ["en", "Follow us on Instagram"]])("uses the official link and accessible label in %s", (locale, text) => {
    const onClick = vi.fn();
    render(<InstagramLink locale={locale} onClick={onClick} />);
    const link = screen.getByRole("link", { name: new RegExp(text) });
    expect(link.getAttribute("href")).toBe("https://www.instagram.com/nomadafantasma.gt/");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledOnce();
  });
});
