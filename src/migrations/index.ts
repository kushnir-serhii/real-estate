import * as migration_20261228_125056_initial from './20261228_125056_initial';
import * as migration_20261228_132906_collections from './20261228_132906_collections';

export const migrations = [
  {
    up: migration_20261228_125056_initial.up,
    down: migration_20261228_125056_initial.down,
    name: '20261228_125056_initial',
  },
  {
    up: migration_20261228_132906_collections.up,
    down: migration_20261228_132906_collections.down,
    name: '20261228_132906_collections'
  },
];
