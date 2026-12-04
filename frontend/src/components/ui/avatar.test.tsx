import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DEFAULT_POKEMON_IMAGE, normalizePokemonImageSrc } from "@/lib/image-utils";
import { AvatarImage } from "./avatar";

describe("AvatarImage", () => {
  it("renders the normalized source", () => {
    render(<AvatarImage src="pikachu.png" alt="Pikachu" />);
    expect(screen.getByAltText("Pikachu")).toHaveAttribute(
      "src",
      normalizePokemonImageSrc("pikachu.png")
    );
  });

  it("shows the fallback after the image fails to load", () => {
    render(<AvatarImage src="pikachu.png" alt="Pikachu" />);
    fireEvent.error(screen.getByAltText("Pikachu"));
    expect(screen.getByAltText("Pikachu")).toHaveAttribute("src", DEFAULT_POKEMON_IMAGE);
  });

  it("uses a custom fallback when given", () => {
    render(<AvatarImage src="pikachu.png" alt="Pikachu" fallback="/custom.png" />);
    fireEvent.error(screen.getByAltText("Pikachu"));
    expect(screen.getByAltText("Pikachu")).toHaveAttribute("src", "/custom.png");
  });

  it("clears the error when a new src arrives", () => {
    const { rerender } = render(<AvatarImage src="pikachu.png" alt="Pikachu" />);
    fireEvent.error(screen.getByAltText("Pikachu"));

    rerender(<AvatarImage src="raichu.png" alt="Pikachu" />);

    expect(screen.getByAltText("Pikachu")).toHaveAttribute(
      "src",
      normalizePokemonImageSrc("raichu.png")
    );
  });

  it("keeps the fallback if the same src is re-rendered", () => {
    const { rerender } = render(<AvatarImage src="pikachu.png" alt="Pikachu" />);
    fireEvent.error(screen.getByAltText("Pikachu"));

    rerender(<AvatarImage src="pikachu.png" alt="Pikachu" />);

    expect(screen.getByAltText("Pikachu")).toHaveAttribute("src", DEFAULT_POKEMON_IMAGE);
  });
});
