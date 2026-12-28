import * as migration_20261228_125056_initial from './20261228_125056_initial';
import * as migration_20261228_132906_collections from './20261228_132906_collections';
import * as migration_20261228_145131_agent_photos from './20261228_145131_agent_photos';
import * as migration_20261228_145135_drop_agent_photo_url from './20261228_145135_drop_agent_photo_url';
import * as migration_20261228_165234_amenities_places from './20261228_165234_amenities_places';

export const migrations = [
  {
    up: migration_20261228_125056_initial.up,
    down: migration_20261228_125056_initial.down,
    name: '20261228_125056_initial',
  },
  {
    up: migration_20261228_132906_collections.up,
    down: migration_20261228_132906_collections.down,
    name: '20261228_132906_collections',
  },
  {
    up: migration_20261228_145131_agent_photos.up,
    down: migration_20261228_145131_agent_photos.down,
    name: '20261228_145131_agent_photos',
  },
  {
    up: migration_20261228_145135_drop_agent_photo_url.up,
    down: migration_20261228_145135_drop_agent_photo_url.down,
    name: '20261228_145135_drop_agent_photo_url',
  },
  {
    up: migration_20261228_165234_amenities_places.up,
    down: migration_20261228_165234_amenities_places.down,
    name: '20261228_165234_amenities_places'
  },
];
