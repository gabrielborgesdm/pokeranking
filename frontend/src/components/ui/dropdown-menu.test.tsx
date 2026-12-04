import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

function renderMenu(onItem = vi.fn(), onSubItem = vi.fn()) {
  render(
    <div>
      <DropdownMenu>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={onItem}>Profile</DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>Language</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem onClick={onSubItem}>Português</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
      <p>outside</p>
    </div>
  );
  return { onItem, onSubItem };
}

describe("DropdownMenu", () => {
  it("is closed until the trigger is clicked", async () => {
    const user = userEvent.setup();
    renderMenu();
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();

    await user.click(screen.getByText("Open"));

    expect(screen.getByText("Profile")).toBeInTheDocument();
    expect(screen.getByText("Open")).toHaveAttribute("aria-expanded", "true");
  });

  it("closes when the trigger is clicked again", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));
    await user.click(screen.getByText("Open"));

    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
  });

  it("renders the content in a portal on document.body", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));

    expect(screen.getByRole("menu").parentElement).toBe(document.body);
  });

  it("closes on an outside click", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));
    await user.click(screen.getByText("outside"));

    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
  });

  it("stays open when clicking inside the content", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));
    await user.click(screen.getByRole("menu"));

    expect(screen.getByText("Profile")).toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));
    await user.keyboard("{Escape}");

    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
    expect(screen.getByText("Open")).toHaveFocus();
  });

  it("runs the item's handler and closes after selecting an item", async () => {
    const user = userEvent.setup();
    const { onItem } = renderMenu();
    await user.click(screen.getByText("Open"));
    await user.click(screen.getByText("Profile"));

    expect(onItem).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
  });

  it("opens and closes the sub-menu from its trigger", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));
    expect(screen.queryByText("Português")).not.toBeInTheDocument();

    await user.click(screen.getByText("Language"));
    expect(screen.getByText("Português")).toBeInTheDocument();
    expect(screen.getByText("Language").closest("[data-slot]")).toHaveAttribute(
      "data-state",
      "open"
    );

    await user.click(screen.getByText("Language"));
    expect(screen.queryByText("Português")).not.toBeInTheDocument();
  });

  it("keeps both menus open when clicking inside the sub-menu container", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));
    await user.click(screen.getByText("Language"));
    const subMenu = screen.getAllByRole("menu")[1];
    await user.click(subMenu);

    expect(screen.getByText("Português")).toBeInTheDocument();
    expect(screen.getByText("Profile")).toBeInTheDocument();
  });

  it("closes both menus after selecting a sub-menu item", async () => {
    const user = userEvent.setup();
    const { onSubItem } = renderMenu();
    await user.click(screen.getByText("Open"));
    await user.click(screen.getByText("Language"));
    await user.click(screen.getByText("Português"));

    expect(onSubItem).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Português")).not.toBeInTheDocument();
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
  });

  it("closes the sub-menu on an outside click", async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByText("Open"));
    await user.click(screen.getByText("Language"));
    await user.click(screen.getByText("outside"));

    expect(screen.queryByText("Português")).not.toBeInTheDocument();
  });

  it("supports controlled usage", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <DropdownMenu open={false} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Profile</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
    await user.click(screen.getByText("Open"));

    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByText("Profile")).not.toBeInTheDocument();
  });
});
