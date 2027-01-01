import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MatrixView } from "./MatrixView";

describe("MatrixView", () => {
  it("renders a titled matrix table", () => {
    render(
      <MatrixView
        desc={{ style: "matrix", title: "Inventory", headers: ["#", "Item"], rows: [["1", "Sword"]] }}
      />,
    );
    expect(screen.getByText("Inventory")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Item" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Sword" })).toBeInTheDocument();
  });

  it("renders rows without headers", () => {
    render(<MatrixView desc={{ rows: [["a", "b"]] }} />);
    expect(screen.getByRole("cell", { name: "a" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader")).not.toBeInTheDocument();
  });
});
