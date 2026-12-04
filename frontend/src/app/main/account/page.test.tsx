import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PokemonResponseDto } from "@pokeranking/api-client";
import { useForm, type UseFormReturn } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "./page";

interface AccountValues {
  username: string;
  profilePic: string;
  newPassword: string;
  confirmPassword: string;
}

let userData: { profilePic?: string } | null = null;
let formRef: UseFormReturn<AccountValues> | null = null;

vi.mock("@/features/users", () => ({
  useAccountForm: () => {
    const form = useForm<AccountValues>({
      defaultValues: {
        username: "ash",
        profilePic: userData?.profilePic ?? "",
        newPassword: "",
        confirmPassword: "",
      },
    });
    formRef = form;
    return {
      form,
      error: null,
      success: false,
      isLoading: false,
      isLoadingUser: false,
      userData,
      onSubmit: vi.fn(),
    };
  },
}));

const RAICHU = { _id: "2", name: "Raichu", image: "raichu.png" } as PokemonResponseDto;

vi.mock("@/features/pokemon-picker", () => ({
  SelectPokemonDialog: ({ onSelect }: { onSelect: (p: PokemonResponseDto) => void }) => (
    <button onClick={() => onSelect(RAICHU)}>choose-raichu</button>
  ),
}));

vi.mock("@/components/pokemon-avatar", () => ({
  PokemonAvatar: ({ src, alt }: { src?: string | null; alt?: string }) => (
    <div data-testid="avatar" data-src={src ?? ""} data-alt={alt ?? ""} />
  ),
}));

describe("AccountPage avatar", () => {
  beforeEach(() => {
    userData = null;
    formRef = null;
  });

  it("shows the avatar from the user's data", () => {
    userData = { profilePic: "pikachu.png" };
    render(<AccountPage />);

    expect(screen.getByTestId("avatar")).toHaveAttribute("data-src", "pikachu.png");
  });

  it("shows no avatar when the user has none", () => {
    render(<AccountPage />);
    expect(screen.getByTestId("avatar")).toHaveAttribute("data-src", "");
  });

  it("shows the picked pokemon and writes it to the form with validation", async () => {
    userData = { profilePic: "pikachu.png" };
    const user = userEvent.setup();
    render(<AccountPage />);
    const setValue = vi.spyOn(formRef!, "setValue");

    await user.click(screen.getByText("choose-raichu"));

    expect(screen.getByTestId("avatar")).toHaveAttribute("data-src", "raichu.png");
    expect(screen.getByTestId("avatar")).toHaveAttribute("data-alt", "Raichu");
    expect(setValue).toHaveBeenCalledWith("profilePic", "raichu.png", {
      shouldValidate: true,
    });
    expect(formRef!.getValues("profilePic")).toBe("raichu.png");
  });

  it("does not touch the form just because the user data loaded", () => {
    userData = { profilePic: "pikachu.png" };
    render(<AccountPage />);
    const dirty = formRef!.formState.isDirty;
    expect(dirty).toBe(false);
  });
});
