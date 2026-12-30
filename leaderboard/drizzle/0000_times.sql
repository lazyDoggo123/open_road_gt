CREATE TABLE finishes (
  id INTEGER PRIMARY KEY,
  edit_key TEXT NOT NULL UNIQUE,
  map INTEGER NOT NULL,
  car INTEGER NOT NULL,
  paint INTEGER NOT NULL,
  tag TEXT NOT NULL,
  ms INTEGER NOT NULL,
  dodged INTEGER NOT NULL,
  total INTEGER NOT NULL,
  revision INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX map_times ON finishes(map,ms,id);
--> statement-breakpoint
CREATE INDEX car_times ON finishes(map,car,ms,id);
