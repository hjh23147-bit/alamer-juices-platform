import { type SourceCatalogSheet } from './types';
import { sheet01NormalJuices } from './01_normal_juices';
import { sheet02HotDrinks } from './02_hot_drinks';
import { sheet03SpecialOrders } from './03_special_orders';
import { sheet04YemeniSandwiches } from './04_yemeni_sandwiches';
import { sheet05DoubleJuices } from './05_double_juices';
import { sheet06MochaSandwiches } from './06_mocha_sandwiches';
import { sheet07Addons } from './07_addons';
import { sheet08SahaJuices } from './08_saha_juices';
import { sheet09BrownSandwiches } from './09_brown_sandwiches';
import { sheet10FruitsKilo } from './10_fruits_kilo';

export * from './types';

export const ALL_CATALOG_SHEETS: SourceCatalogSheet[] = [
  sheet01NormalJuices,
  sheet02HotDrinks,
  sheet03SpecialOrders,
  sheet04YemeniSandwiches,
  sheet05DoubleJuices,
  sheet06MochaSandwiches,
  sheet07Addons,
  sheet08SahaJuices,
  sheet09BrownSandwiches,
  sheet10FruitsKilo,
];
