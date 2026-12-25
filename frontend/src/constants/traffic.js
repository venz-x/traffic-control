/**
 * Single source of truth for canonical lane names and vehicle classes
 * matching ml/constants.py and SPEC.md Section 6 verbatim.
 */

export const DEFAULT_JUNCTION_ID = 'JUNC-01';

export const LANES = Object.freeze(['north', 'south', 'east', 'west']);

export const LANE_LABELS = Object.freeze({
  north: 'North',
  south: 'South',
  east: 'East',
  west: 'West',
});

export const LANE_SHORT = Object.freeze({
  north: 'N',
  south: 'S',
  east: 'E',
  west: 'W',
});

export const VEHICLE_LABELS = Object.freeze([
  'bicycle',
  'car',
  'motorcycle',
  'bus',
  'truck',
]);

export const VEHICLE_DISPLAY = Object.freeze({
  car: { label: 'Cars', short: 'Car' },
  motorcycle: { label: 'Motorcycles', short: 'Moto' },
  bus: { label: 'Buses', short: 'Bus' },
  truck: { label: 'Trucks', short: 'Truck' },
  bicycle: { label: 'Bicycles', short: 'Bike' },
});
