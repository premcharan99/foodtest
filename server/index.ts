import 'dotenv/config';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3001;
const isProduction = process.env.NODE_ENV === 'production';

const app = createApp({ serveStatic: isProduction });

app.listen(port, () => {
  console.log(`NutriScan Live API listening on http://localhost:${port} (zero-storage mode)`);
});
