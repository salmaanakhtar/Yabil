import { createBrowserRouter } from "react-router-dom";

import { StockWorkbenchScreen } from "./screens/stock-workbench";

export const router = createBrowserRouter([
  {
    element: <StockWorkbenchScreen />,
    path: "/"
  }
]);
