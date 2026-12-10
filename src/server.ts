import app from './app.js';
import { env } from './config/env.js';

const PORT = env.PORT;
const NODE_ENV = env.NODE_ENV;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} in ${NODE_ENV}`);
});
