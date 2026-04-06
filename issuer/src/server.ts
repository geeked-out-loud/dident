import { createIssuerApp } from "./api";
import { issuer } from "./index";

const port = Number(process.env.ISSUER_PORT ?? 3001);
const app = createIssuerApp(issuer);

app.listen(port, () => {
  console.log(`DIDENT issuer listening on port ${port}`);
});
