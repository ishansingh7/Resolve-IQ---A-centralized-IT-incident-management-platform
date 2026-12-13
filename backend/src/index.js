import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';

const port = Number(process.env.PORT ?? 3001);
const app = createApp(process.env.JWT_SECRET);
await connectDatabase(process.env.MONGODB_URI);
app.listen(port, () => console.log(`ResolveIQ connected to MongoDB and is listening on port ${port}.`));
