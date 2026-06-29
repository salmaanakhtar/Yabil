import {
  Layer,
  Section,
  Tile
} from "@carbon/react";
import { PageShell } from "@yabil/ui";

const rows = [
  {
    barcode: "600100000010",
    department: "Beverages",
    description: "Cola Strawberry 12x100ml",
    p1Incl: "10.00",
    p1Excl: "8.70",
    quantity: "5",
    stockCode: "COLA-STR-12X100"
  }
];

export function StockWorkbenchScreen() {
  return (
    <PageShell
      title="Stock Master"
    >
      <Layer>
        <Tile style={{ border: "1px solid #e0e0e0", minHeight: "24rem" }}>
          <Section level={3}>
            <table className="stock-sample-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Stock Code</th>
                  <th>Description</th>
                  <th>Qty</th>
                  <th>P1 Incl</th>
                  <th>P1 Excl</th>
                  <th>Barcode</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.stockCode}>
                    <td>{row.department}</td>
                    <td>{row.stockCode}</td>
                    <td>{row.description}</td>
                    <td>{row.quantity}</td>
                    <td>{row.p1Incl}</td>
                    <td>{row.p1Excl}</td>
                    <td>{row.barcode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </Tile>
      </Layer>
    </PageShell>
  );
}
