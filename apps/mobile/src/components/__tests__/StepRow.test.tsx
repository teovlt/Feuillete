import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { steps } from "@/dev/fixtures";

import { StepRow, StepTimer } from "../StepRow";

describe("minuteur d'étape", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const advance = async (ms: number) => {
    await act(async () => {
      jest.advanceTimersByTime(ms);
    });
  };

  it("se lance, décompte, se met en pause et prend une minute de plus", async () => {
    await render(<StepTimer seconds={90} />);
    expect(screen.getByText("01:30")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Lancer" }));
    await advance(10_000);
    expect(screen.getByText("01:20")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Pause" }));
    await advance(10_000);
    expect(screen.getByText("01:20")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "+1 min" }));
    expect(screen.getByText("02:20")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Remettre à zéro" }));
    expect(screen.getByText("01:30")).toBeOnTheScreen();
  });

  it("prévient quand c'est prêt", async () => {
    const onDone = jest.fn();
    await render(<StepTimer seconds={3} onDone={onDone} />);
    await fireEvent.press(screen.getByRole("button", { name: "Lancer" }));
    await advance(3_500);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.getByText("C'est prêt !")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Relancer" })).toBeOnTheScreen();
  });

  it("la ligne d'étape affiche le texte et un minuteur compact", async () => {
    await render(<StepRow step={steps[0]!} index={1} total={3} />);
    expect(screen.getByText(steps[0]!.text)).toBeOnTheScreen();
    expect(screen.getByLabelText("Étape 1 sur 3")).toBeOnTheScreen();
    const chip = screen.getByRole("button", { name: "Minuteur, 12 minutes. Lancer" });
    await fireEvent.press(chip);
    await advance(2_000);
    expect(screen.getByRole("button", { name: "Minuteur, 11 minutes 58 secondes. Pause" })).toBeOnTheScreen();
  });

  it("le mode cuisine affiche l'étape en grand", async () => {
    await render(<StepRow step={steps[1]!} index={2} total={3} variant="cooking" />);
    expect(screen.getByText("Étape 2 sur 3")).toBeOnTheScreen();
    expect(screen.queryByText("Minuteur")).toBeNull();
  });
});
