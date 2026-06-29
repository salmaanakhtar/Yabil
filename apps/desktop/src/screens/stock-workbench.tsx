import {
  Button,
  ClickableTile,
  Column,
  Grid,
  Layer,
  Section,
  StructuredListBody,
  StructuredListCell,
  StructuredListRow,
  StructuredListWrapper,
  Tag,
  Tile
} from "@carbon/react";
import { ArrowRight } from "@carbon/icons-react";
import { PageShell } from "@yabil/ui";

const phaseTwoHighlights = [
  {
    id: "contracts",
    label: "Contracts",
    text: "Shared Zod contracts now define departments, parent items, SKUs, stock master filters, and opening balance inputs."
  },
  {
    id: "domain",
    label: "Domain",
    text: "The stock domain layer calculates P1-P5 exclusive prices from inclusive values at 15% VAT and manages opening-balance stock snapshots."
  },
  {
    id: "api",
    label: "API",
    text: "The Fastify API exposes company-scoped stock routes, admin role checks, and repository boundaries for future MongoDB adapters."
  }
];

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
      aside={
        <Tile style={{ border: "1px solid #e0e0e0" }}>
          <p style={{ color: "#525252", marginBottom: "0.5rem" }}>Current module focus</p>
          <strong>Stock/Product Management</strong>
          <p style={{ color: "#525252", lineHeight: 1.5, marginTop: "0.75rem" }}>
            Phase 2 establishes the monorepo, backend API foundation, shared contracts, and a
            desktop shell before full stock CRUD UI work starts.
          </p>
        </Tile>
      }
      eyebrow="Phase 2 foundation"
      subtitle="This desktop shell is intentionally light. It gives the project a real Electron + React starting point while the stock API, shared contracts, and domain rules are wired in behind it."
      title="Yabil Stock Workbench"
    >
      <Grid condensed fullWidth>
        <Column lg={8} md={4} sm={4}>
          <Layer>
            <Tile style={{ border: "1px solid #e0e0e0", minHeight: "24rem" }}>
              <Section level={3}>
                <h2 style={{ fontWeight: 400, marginBottom: "1rem" }}>Phase 2 deliverables</h2>
                <StructuredListWrapper selection={false}>
                  <StructuredListBody>
                    {phaseTwoHighlights.map((highlight) => (
                      <StructuredListRow key={highlight.id}>
                        <StructuredListCell head>{highlight.label}</StructuredListCell>
                        <StructuredListCell>{highlight.text}</StructuredListCell>
                      </StructuredListRow>
                    ))}
                  </StructuredListBody>
                </StructuredListWrapper>
              </Section>
            </Tile>
          </Layer>
        </Column>
        <Column lg={8} md={4} sm={4}>
          <Layer>
            <Tile style={{ border: "1px solid #e0e0e0", minHeight: "24rem" }}>
              <Section level={3}>
                <h2 style={{ fontWeight: 400, marginBottom: "1rem" }}>Stock master contract sample</h2>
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
                <div style={{ display: "flex", gap: "0.75rem", marginTop: "1rem" }}>
                  <Tag type="blue">15% VAT</Tag>
                  <Tag type="cool-gray">SKU rows</Tag>
                  <Tag type="green">Opening balance ready</Tag>
                </div>
              </Section>
            </Tile>
          </Layer>
        </Column>
      </Grid>

      <div
        style={{
          display: "grid",
          gap: "1rem",
          gridTemplateColumns: "repeat(auto-fit, minmax(18rem, 1fr))",
          marginTop: "2rem"
        }}
      >
        <ClickableTile href="http://localhost:3000/health" renderIcon={ArrowRight}>
          Backend health endpoint
        </ClickableTile>
        <ClickableTile href="http://localhost:3000/api/v1/stock-skus" renderIcon={ArrowRight}>
          Stock master API route
        </ClickableTile>
        <Tile style={{ border: "1px solid #e0e0e0" }}>
          <p style={{ color: "#525252", marginBottom: "0.75rem" }}>Next implementation step</p>
          <strong>Phase 3: stock CRUD UI and Mongo-backed adapters</strong>
        </Tile>
      </div>

      <Button
        kind="primary"
        renderIcon={ArrowRight}
        style={{ marginTop: "2rem" }}
      >
        Continue from the approved stock spec
      </Button>
    </PageShell>
  );
}
