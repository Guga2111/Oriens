import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Collapse } from "@/components/ui/collapse";
import { NotificationBadge } from "@/components/ui/notification-badge";
import { NumberTicker } from "@/components/ui/number-ticker";
import { StepLine, StepMark } from "@/components/ui/stepper";
import { Table, TableBody, TableHeader, TableRow } from "@/components/ui/table";
import { TableSortHead } from "@/components/ui/table-sort-head";
import { useFlipList } from "@/hooks/useFlipList";
import { motionMs, shake } from "@/lib/motion";

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute("style");
});

// O build de produção encurta "250ms" para ".25s"
it.each([["250ms", 250], [".25s", 250], ["0.8s", 800], ["", 0]])("motionMs lê %j como %d ms", (value, ms) => {
  document.documentElement.style.setProperty("--motion-base", value);
  expect(motionMs("--motion-base")).toBe(ms);
});

describe("Collapse", () => {
  it("tira o conteúdo do DOM na hora quando não há animação", () => {
    const { rerender } = render(<Collapse open>Itens</Collapse>);
    rerender(<Collapse open={false}>Itens</Collapse>);
    expect(screen.queryByText("Itens")).not.toBeInTheDocument();
  });

  it("com animação, espera o fim dela para sair", () => {
    const real = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((el) =>
      el.classList.contains("t-collapse") ? ({ animationName: "t-collapse-open" } as CSSStyleDeclaration) : real(el),
    );
    const { container, rerender } = render(<Collapse open>Itens</Collapse>);
    expect(container.firstElementChild).not.toHaveAttribute("data-animate");
    rerender(<Collapse open={false}>Itens</Collapse>);
    expect(screen.getByText("Itens")).toBeInTheDocument();
    // O jsdom não tem AnimationEvent, então o React ouve o nome com prefixo
    fireEvent(container.firstElementChild!, new Event("webkitAnimationEnd", { bubbles: true }));
    expect(screen.queryByText("Itens")).not.toBeInTheDocument();
  });
});

describe("NumberTicker", () => {
  it("conta na tela e entrega ao leitor de tela só o valor final", () => {
    document.documentElement.style.setProperty("--motion-number", "800ms");
    render(<NumberTicker value={2200} />);
    expect(screen.getByText("0")).toHaveAttribute("aria-hidden");
    expect(screen.getByText("2.200")).toHaveClass("sr-only");
  });

  it("troca direto quando instant", () => {
    document.documentElement.style.setProperty("--motion-number", "800ms");
    const { container, rerender } = render(<NumberTicker value={80} instant />);
    rerender(<NumberTicker value={81} instant />);
    expect(container.querySelector("[aria-hidden]")).toHaveTextContent("81");
  });
});

describe("StepMark", () => {
  it("vira check ao concluir e só anima a mudança", () => {
    const { container, rerender } = render(<StepMark state="current">1</StepMark>);
    expect(container.firstElementChild).not.toHaveAttribute("data-animate");
    rerender(<StepMark state="complete">1</StepMark>);
    expect(container.firstElementChild).toHaveAttribute("data-animate", "true");
    expect(container.querySelector("svg")).toBeInTheDocument();
    expect(screen.queryByText("1")).not.toBeInTheDocument();
  });

  it("marca a ligação concluída", () => {
    const { container } = render(<StepLine filled />);
    expect(container.firstElementChild).toHaveAttribute("data-filled", "true");
  });
});

it("NotificationBadge mantém o número enquanto sai", () => {
  const { container, rerender } = render(<NotificationBadge show count={3} />);
  rerender(<NotificationBadge show={false} count={0} />);
  expect(container.firstElementChild).toHaveAttribute("data-open", "false");
  expect(container).toHaveTextContent("3");
});

it("shake balança uma vez por chamada", () => {
  const input = document.createElement("input");
  shake(input);
  expect(input).toHaveClass("t-shake");
  fireEvent.animationEnd(input);
  expect(input).not.toHaveClass("t-shake");
});

it("o fim da animação de um filho não interrompe a do pai", () => {
  const group = document.createElement("div");
  const child = group.appendChild(document.createElement("span"));
  shake(group);
  fireEvent.animationEnd(child);
  expect(group).toHaveClass("t-shake");
});

it("a seleção mantém o próprio fundo enquanto o indicador não foi medido", () => {
  render(<SegmentedControl label="Período" value="7" onValueChange={() => {}} options={[{ value: "7", label: "7d" }, { value: "30", label: "30d" }]} />);
  expect(screen.getByLabelText("Período")).not.toHaveAttribute("data-slide");
  expect(screen.getByRole("radio", { name: "7d" })).toHaveAttribute("data-state", "on");
});

function SortableNames() {
  const [desc, setDesc] = useState(false);
  const names = desc ? ["Remada", "Agachamento"] : ["Agachamento", "Remada"];
  const body = useFlipList<HTMLTableSectionElement>(String(desc));
  return (
    <Table>
      <TableHeader>
        <TableRow><TableSortHead direction={desc ? "desc" : "asc"} onSort={() => setDesc(!desc)}>Exercício</TableSortHead></TableRow>
      </TableHeader>
      <TableBody ref={body}>{names.map((name) => <tr key={name} data-testid={name}><td>{name}</td></tr>)}</TableBody>
    </Table>
  );
}

it("ao ordenar, anuncia a direção e desliza as linhas do lugar antigo", () => {
  vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
    return this.parentElement ? Array.from(this.parentElement.children).indexOf(this) * 40 : 0;
  });
  render(<SortableNames />);
  expect(screen.getByRole("columnheader")).toHaveAttribute("aria-sort", "ascending");
  act(() => screen.getByRole("button", { name: "Exercício" }).click());
  expect(screen.getByRole("columnheader")).toHaveAttribute("aria-sort", "descending");
  expect(screen.getByTestId("Remada")).toHaveClass("t-flip");
  expect(screen.getByTestId("Remada").style.getPropertyValue("--flip-y")).toBe("40px");
});
