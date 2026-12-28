import * as migration_20261228_125056_initial from './20261228_125056_initial';

export const migrations = [
  {
    up: migration_20261228_125056_initial.up,
    down: migration_20261228_125056_initial.down,
    name: '20261228_125056_initial'
  },
];
