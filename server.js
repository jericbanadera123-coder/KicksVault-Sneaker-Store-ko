const express = require("express");
const path = require("path");
const { execFile } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const inventory = [
  { id: 1, name: "Nike Air Force 1 '07", brand: "Nike", priceCents: 549500, stock: 8, size: "US 9 / EU 42.5" },
  { id: 2, name: "Adidas Samba OG", brand: "Adidas", priceCents: 620000, stock: 12, size: "US 8.5 / EU 42" },
  { id: 3, name: "New Balance 550", brand: "New Balance", priceCents: 685000, stock: 10, size: "US 10 / EU 44" }
];

app.get("/api/products", (req, res) => {
  res.json({ products: inventory });
});

app.post("/api/order", (req, res) => {
  const productId = Number(req.body.productId);
  const quantity = Number(req.body.quantity);
  const promoFlag = req.body.applyPromo ? 1 : 0;

  const product = inventory.find((item) => item.id === productId);
  if (!product) {
    return res.status(400).json({ error: "Invalid sneaker selection." });
  }

  const binaryPath = path.join(__dirname, "backend", "sneaker_order");
  const args = [
    String(product.id),
    String(quantity),
    String(product.stock),
    String(product.priceCents),
    String(promoFlag)
  ];

  execFile(binaryPath, args, (err, stdout, stderr) => {
    if (err) {
      return res.status(500).json({ error: "COBOL execution failed.", details: stderr || err.message });
    }

    const line = stdout.trim();
    const fields = Object.fromEntries(
      line.split("|").map((part) => {
        const [k, ...rest] = part.split("=");
        return [k, rest.join("=")];
      })
    );

    if (fields.STATUS !== "OK") {
      return res.status(400).json({ error: fields.REASON || "Order rejected by COBOL.", cobolRaw: line });
    }

    const stockLeft = Number(fields.STOCK_LEFT);
    product.stock = stockLeft;

    return res.json({
      message: "Order processed by COBOL backend.",
      order: {
        item: fields.ITEM,
        quantity: Number(fields.QTY),
        unitPriceCents: Number(fields.UNIT_CENTS),
        subtotalCents: Number(fields.SUBTOTAL_CENTS),
        discountCents: Number(fields.DISCOUNT_CENTS),
        totalCents: Number(fields.TOTAL_CENTS),
        stockLeft
      },
      products: inventory,
      cobolRaw: line
    });
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Sneaker Store running on http://localhost:${PORT}`);
});
