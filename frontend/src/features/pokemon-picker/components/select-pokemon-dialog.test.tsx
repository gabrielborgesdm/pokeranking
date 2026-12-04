import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PokemonResponseDto } from "@pokeranking/api-client";
import { describe, expect, it, vi } from "vitest";
import { SelectPokemonDialog } from "./select-pokemon-dialog";

vi.mock("@/hooks/use-back-button-dialog", () => ({
  useBackButtonDialog: () => {},
}));

const PIKACHU = { _id: "1", name: "Pikachu" } as PokemonResponseDto;
const RAICHU = { _id: "2", name: "Raichu" } as PokemonResponseDto;

// The real gallery is heavy (virtualised grid, queries); this stand-in exposes
// the selection the dialog passes down and lets a test pick another pokemon.
vi.mock("./selectable-pokemon-gallery", () => ({
  SelectablePokemonGallery: ({
    selectedPokemon,
    onSelect,
  }: {
    selectedPokemon: PokemonResponseDto | null;
    onSelect: (p: PokemonResponseDto) => void;
  }) => (
    <div>
      <span data-testid="selected">{selectedPokemon?.name ?? "none"}</span>
      <button onClick={() => onSelect({ _id: "2", name: "Raichu" } as PokemonResponseDto)}>
        pick-raichu
      </button>
    </div>
  ),
}));

function renderDialog(props: Partial<React.ComponentProps<typeof SelectPokemonDialog>> = {}) {
  const onOpenChange = vi.fn();
  const onSelect = vi.fn();
  const base = { open: true, onOpenChange, selectedPokemon: PIKACHU, onSelect };
  const utils = render(<SelectPokemonDialog {...base} {...props} />);
  return {
    ...utils,
    onOpenChange,
    onSelect,
    update: (next: Partial<React.ComponentProps<typeof SelectPokemonDialog>>) =>
      utils.rerender(<SelectPokemonDialog {...base} {...props} {...next} />),
  };
}

describe("SelectPokemonDialog", () => {
  it("starts with the externally selected pokemon", () => {
    renderDialog();
    expect(screen.getByTestId("selected")).toHaveTextContent("Pikachu");
  });

  it("resets the temporary selection when reopened", async () => {
    const user = userEvent.setup();
    const { update } = renderDialog();
    await user.click(screen.getByText("pick-raichu"));
    expect(screen.getByTestId("selected")).toHaveTextContent("Raichu");

    update({ open: false });
    update({ open: true });

    expect(screen.getByTestId("selected")).toHaveTextContent("Pikachu");
  });

  it("follows the external selection while open", () => {
    const { update } = renderDialog();
    update({ selectedPokemon: RAICHU });
    expect(screen.getByTestId("selected")).toHaveTextContent("Raichu");
  });

  it("starts empty when nothing is selected, with Select disabled", () => {
    renderDialog({ selectedPokemon: null });
    expect(screen.getByTestId("selected")).toHaveTextContent("none");
    expect(screen.getByText("pokemonPicker.selectDialog.selectButton")).toBeDisabled();
  });

  it("confirms the temporary selection and closes", async () => {
    const user = userEvent.setup();
    const { onSelect, onOpenChange } = renderDialog();
    await user.click(screen.getByText("pick-raichu"));
    await user.click(screen.getByText("pokemonPicker.selectDialog.selectButton"));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ name: "Raichu" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("cancel discards the temporary selection", async () => {
    const user = userEvent.setup();
    const { onSelect, onOpenChange } = renderDialog();
    await user.click(screen.getByText("pick-raichu"));
    await user.click(screen.getByText("pokemonPicker.selectDialog.cancel"));

    expect(onSelect).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByTestId("selected")).toHaveTextContent("Pikachu");
  });
});
