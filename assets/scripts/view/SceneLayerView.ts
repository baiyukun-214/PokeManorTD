import { Component, Node, _decorator } from 'cc';
import { ArtLoader, sharedArtLoader } from './ArtLoader';
import { getBattleSceneLayers, getManorSceneLayers, topLeftToCocos, type SceneLayerLayout } from './ViewLayout';

const { ccclass } = _decorator;

/**
 * 场景分层渲染器（严格按 ART_HANDOFF §2 左上设计坐标叠放）
 * - 秘境战斗：bg / ground / bagzone 放底层，wall / td_stage_1_fg 可放前景层避免遮挡敌怪/被敌怪穿帮
 * - 庄园：manor_bg / manor_ground 放底层，manor_fg 放前景层
 */
@ccclass('SceneLayerView')
export class SceneLayerView extends Component {
  private loader: ArtLoader = sharedArtLoader;
  private bgRoot!: Node;
  private fgRoot!: Node;

  onLoad(): void {
    this.ensureRoots();
  }

  private ensureRoots(): void {
    if (this.bgRoot) return;
    this.bgRoot = new Node('SceneBgRoot');
    this.fgRoot = new Node('SceneFgRoot');
    this.node.addChild(this.bgRoot);
    this.node.addChild(this.fgRoot);
  }

  async renderBattleScene(
    stageIndex: 1 | 2,
    externalBgParent?: Node,
    externalFgParent?: Node,
    loader: ArtLoader = sharedArtLoader,
  ): Promise<void> {
    this.ensureRoots();
    this.loader = loader;
    const bgParent = externalBgParent ?? this.bgRoot;
    const fgParent = externalFgParent ?? this.fgRoot;
    bgParent.removeAllChildren();
    fgParent.removeAllChildren();

    const layers = getBattleSceneLayers(stageIndex);
    const tasks: Promise<unknown>[] = [];
    for (const layer of layers) {
      const isForeground = layer.key.endsWith('_fg');
      const targetParent = isForeground ? fgParent : bgParent;
      tasks.push(this.mountLayer(targetParent, layer));
    }
    await Promise.all(tasks);
  }

  async renderManorScene(
    externalBgParent?: Node,
    externalFgParent?: Node,
    loader: ArtLoader = sharedArtLoader,
  ): Promise<void> {
    this.ensureRoots();
    this.loader = loader;
    const bgParent = externalBgParent ?? this.bgRoot;
    const fgParent = externalFgParent ?? this.fgRoot;
    bgParent.removeAllChildren();
    fgParent.removeAllChildren();

    const layers = getManorSceneLayers();
    const tasks: Promise<unknown>[] = [];
    for (const layer of layers) {
      const isForeground = layer.key.endsWith('_fg');
      tasks.push(this.mountLayer(isForeground ? fgParent : bgParent, layer));
    }
    await Promise.all(tasks);
  }

  private async mountLayer(parent: Node, layer: SceneLayerLayout): Promise<Node> {
    const node = new Node(layer.key.split('/').pop() ?? 'Layer');
    const pos = topLeftToCocos(layer.x, layer.y, layer.width, layer.height);
    node.setPosition(pos.x, pos.y, 0);
    parent.addChild(node);
    await this.loader.applySprite(node, layer.key, { width: layer.width, height: layer.height });
    return node;
  }
}
