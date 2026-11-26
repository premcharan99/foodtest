import { createApp } from '../server/app.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default createApp({ serveStatic: false });
