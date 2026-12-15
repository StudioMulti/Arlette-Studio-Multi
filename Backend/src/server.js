import app from "./app.js";
import env from "./utils/env.js";
import { runDaily } from "./utils/daily.js";
import { purgeOldRentals } from "./models/rentals.js";
import { purgeScrappedBuggies, raiseToMinimumPrice } from "./models/buggies.js";
import { getSetting } from "./models/settings.js";
import { purgeExpiredSessions } from "./models/sessions.js";
import { purgeExpiredPasswordResets } from "./models/passwordResets.js";

app.listen(env.server.port, () => {
  console.log(`Backend running on port ${env.server.port}`)
})

// Buggies priced below the minimum (seed, manual edit) are raised before anyone sees them
raiseToMinimumPrice((await getSetting("minimumPrice")) ?? 0)
  .then((n) => n && console.log(`raised ${n} buggy price(s) to the minimum price`));

runDaily("purged old rentals", purgeOldRentals);
runDaily("deleted scrapped buggies", purgeScrappedBuggies);
runDaily("deleted expired sessions", purgeExpiredSessions);
runDaily("deleted expired password reset links", purgeExpiredPasswordResets);
