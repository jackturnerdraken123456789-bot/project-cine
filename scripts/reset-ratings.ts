// Usage: npm run reset:ratings
// Deletes every rating from the local cinematch.db so community scores start from zero.
import { resetAllRatings } from '../server/db.ts';

const removed = resetAllRatings();
console.log(`Reset complete: removed ${removed} rating(s).`);
