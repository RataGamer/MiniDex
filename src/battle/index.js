import './styles.css';
import './champions.css';
import { BattleView } from './ui/BattleView.js';

export function mountBattle(container, bridge) {
  const view = new BattleView(container, bridge);
  return () => view.destroy();
}
