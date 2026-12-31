<script lang="ts">
  /**
   * The sketch round's canvas: notework's drawing UI on the visual.editor engine, trimmed to one raster
   * layer, with the round timer and a leave (Esc) control on the tool stream.
   */
  import { onMount, untrack, type Snippet } from 'svelte';
  import { get_input_frame, active_input_frame, min_box, HorizontalSlider, NumberBox, parse_number, HoldLayer, StaticButton, localized, say } from '@legitminh/keyflow';
  import { CanvasRenderer, InputController, ViewTransform, fromPointerEvents, growQuad, nudgeQuad, quadAngle, rectQuad, translateQuad, turnQuad, moveCorner, moveEdge, edgeMidpoint,
    sanitizeBrush, KRITA_BASIC_PACK, SHAPE_KINDS, fillable, type Brush, type VisualEditor, type Rect, type Quad, type Ruler, type ShapeKind } from 'visual.editor';
  import { BrushConfigure, BrushTypes, ColorPalette, Control, EyedropperIcon, ReferenceIcon, ReferenceTool as SharedReferenceTool, RulerBar, RulerTool, SlotIcon, SnapKey, ToolIcon, ToolPane, TransformTools, type RulerToolExports, type ToolPaneController } from 'visual.editor/keyflow';
  import { finalImage } from '../game/images';
  import { brushSlotCount, loadBrushSlots, saveBrushSlots, loadPalette, savePalette, loadRecentColors, saveRecentColors, type BrushSlot } from './brushSlots';

  type CanvasTool = 'brush' | 'eraser' | 'shape' | 'fill' | 'eyedropper' | 'lasso' | 'pan' | 'transform';
  let { editor: initialEditor, locked = false, slots: slotSetting, leading, steady, trailing }: {
    editor: VisualEditor;
    /** Brush slots on the toolbar (the host's setting; 1…8). */
    slots?: number;
    /** After submitting: the drawing is kept but can't change until "edit". */
    locked?: boolean;
    /** Tool-stream items before and after the drawing tools (leave, done). */
    leading?: Snippet; trailing?: Snippet;
    /** What stays in view with every tool, also while transforming (the timer). */
    steady?: Snippet;
  } = $props();
  /** The canvas is made for one drawing; a new drawing mounts a new canvas. */
  const editor = untrack(() => initialEditor);
  // The built-in brush types (the Krita basic pack), offered on the brush panel; not saved with the drawing.
  for (const brush of KRITA_BASIC_PACK) if (!editor.brushes.has(`builtin:${brush.name}`)) editor.addBrush(`builtin:${brush.name}`, brush, false);

  const frame = get_input_frame();
  const view = new ViewTransform(editor.width, editor.height);
  let renderer: CanvasRenderer | undefined;
  let canvas = $state<HTMLCanvasElement>(), viewport = $state<HTMLDivElement>();
  let referenceTool = $state<{ toggle(): void }>(), referencesShown = $state<boolean>();
  let brushMenu = $state<ToolPaneController>(), eraserMenu = $state<ToolPaneController>(), shapeMenu = $state<ToolPaneController>(), viewMenu = $state<ToolPaneController>();
  /** The ruler (an editor aid, never saved) and whether the toolbar is its config bar. */
  let rulerTool = $state<RulerToolExports>(), ruler = $state<Ruler>(), rulerEditing = $state(false);
  /** Flip: the drawing shown mirrored, to look at it afresh. Only the view changes. */
  let flipped = $state(false);

  const read = <T,>(...args: [...unknown[], T]): T => args[args.length - 1] as T;
  let revision = $state(0), stateVersion = $state(0), selectionVersion = $state(0), viewVersion = $state(0);
  let notice = $state('');
  const t = $derived(localized({
    en: { filled: 'filled.', noFill: 'nothing to fill there.', noSelection: 'nothing selected.', picked: 'picked {color}.', noPick: 'nothing to pick there.', empty: 'the canvas is empty.',
      penSize: 'pen size', penSizeValue: 'pen size value', opacity: 'opacity', opacityValue: 'brush opacity value', opacityLabel: 'brush opacity', samples: 'eyedropper samples', allLayers: 'all layers', activeLayer: 'active layer',
      eraserSize: 'eraser size', eraserSizeValue: 'eraser size value', shortcuts: 'shortcuts', undo: 'undo', redo: 'redo', transformTools: 'transform tools', drawingToolbar: 'drawing toolbar',
      brush: 'brush', brushN: 'brush {n}', again: '{tool} · choose again for settings', eraser: 'eraser', fill: 'bucket', fillTitle: 'bucket · fill an area with the brush color', eyedropper: 'eyedropper',
      eyedropperTitle: 'eyedropper · touch the canvas, then lift to give that color to the brush', reference: 'reference', referenceTitle: 'reference images · show or hide', lasso: 'lasso', transform: 'transform',
      view: 'view', viewTitle: 'zoom and pan', clear: 'clear', deselect: 'deselect', zoomOut: 'zoom out', zoomIn: 'zoom in', pan: 'pan', fit: 'fit canvas', brushSettings: 'brush settings', eraserSettings: 'eraser settings',
      shape: 'shape', shapeKind: 'shape ({kind})', shapeSettings: 'shape settings', shapeSize: 'shape size', shapeSizeValue: 'shape size value', shapeOpacity: 'shape opacity', shapeOpacityValue: 'shape opacity value',
      fillShape: 'fill shape', fillOn: 'fill · on', fillOff: 'fill · off', noInside: 'lines have no inside to fill', filledKind: 'filled',
      line: 'line', square: 'square', rectangle: 'rectangle', circle: 'circle', oval: 'oval',
      ruler: 'ruler', rulerTitle: 'ruler · show or hide; tap the ruler to set it', flip: 'flip', flipTitle: 'flip · show the drawing mirrored, without changing it',
      flipped: 'showing the drawing flipped.', unflipped: 'showing the drawing as it is.', configureRuler: 'configure ruler', closeRuler: 'close ruler config',
      rulerDone: 'done with the ruler', straightRuler: 'straight ruler', circleRuler: 'circle ruler', ellipseRuler: 'ellipse ruler', rotate: 'rotate', rotateLeft: 'rotate left', rotateRight: 'rotate right',
      rulerAngle: 'ruler angle', level: 'level', length: 'length', diameter: 'diameter', width: 'width', height: 'height', smaller: 'smaller', larger: 'larger', hideRuler: 'hide ruler' },
    vi: { filled: 'đã tô.', noFill: 'không có gì để tô ở đó.', noSelection: 'chưa chọn gì.', picked: 'đã lấy màu {color}.', noPick: 'không có màu để lấy ở đó.', empty: 'khung vẽ đang trống.',
      penSize: 'cỡ bút', penSizeValue: 'giá trị cỡ bút', opacity: 'độ đậm', opacityValue: 'giá trị độ đậm của cọ', opacityLabel: 'độ đậm của cọ', samples: 'ống hút màu lấy từ', allLayers: 'mọi lớp', activeLayer: 'lớp đang dùng',
      eraserSize: 'cỡ tẩy', eraserSizeValue: 'giá trị cỡ tẩy', shortcuts: 'phím tắt', undo: 'hoàn tác', redo: 'làm lại', transformTools: 'công cụ biến đổi', drawingToolbar: 'thanh công cụ vẽ',
      brush: 'cọ', brushN: 'cọ {n}', again: '{tool} · chọn lần nữa để cài đặt', eraser: 'tẩy', fill: 'xô màu', fillTitle: 'xô màu · tô một vùng bằng màu của cọ', eyedropper: 'ống hút màu',
      eyedropperTitle: 'ống hút màu · chạm vào khung vẽ rồi nhấc lên để lấy màu đó cho cọ', reference: 'ảnh tham khảo', referenceTitle: 'ảnh tham khảo · hiện hoặc ẩn', lasso: 'chọn tự do', transform: 'biến đổi',
      view: 'xem', viewTitle: 'thu phóng và kéo', clear: 'xóa', deselect: 'bỏ chọn', zoomOut: 'thu nhỏ', zoomIn: 'phóng to', pan: 'kéo', fit: 'vừa khung vẽ', brushSettings: 'cài đặt cọ', eraserSettings: 'cài đặt tẩy',
      shape: 'hình', shapeKind: 'hình ({kind})', shapeSettings: 'cài đặt hình', shapeSize: 'cỡ nét hình', shapeSizeValue: 'giá trị cỡ nét hình', shapeOpacity: 'độ đậm của hình', shapeOpacityValue: 'giá trị độ đậm của hình',
      fillShape: 'tô kín hình', fillOn: 'tô kín · bật', fillOff: 'tô kín · tắt', noInside: 'đường thẳng không có bên trong để tô', filledKind: 'tô kín',
      line: 'đường thẳng', square: 'hình vuông', rectangle: 'hình chữ nhật', circle: 'hình tròn', oval: 'hình bầu dục',
      ruler: 'thước', rulerTitle: 'thước · hiện hoặc ẩn; chạm vào thước để chỉnh', flip: 'lật', flipTitle: 'lật · xem hình vẽ qua gương, không thay đổi nó',
      flipped: 'đang xem hình vẽ bị lật.', unflipped: 'đang xem hình vẽ như cũ.', configureRuler: 'chỉnh thước', closeRuler: 'đóng chỉnh thước',
      rulerDone: 'xong với thước', straightRuler: 'thước thẳng', circleRuler: 'thước tròn', ellipseRuler: 'thước bầu dục', rotate: 'xoay', rotateLeft: 'xoay trái', rotateRight: 'xoay phải',
      rulerAngle: 'góc thước', level: 'nằm ngang', length: 'chiều dài', diameter: 'đường kính', width: 'chiều rộng', height: 'chiều cao', smaller: 'nhỏ hơn', larger: 'lớn hơn', hideRuler: 'ẩn thước' },
    zh: { filled: '已填充。', noFill: '那里没有可填充的区域。', noSelection: '没有选中任何内容。', picked: '已取色 {color}。', noPick: '那里没有可取的颜色。', empty: '画布是空的。',
      penSize: '笔刷大小', penSizeValue: '笔刷大小数值', opacity: '不透明度', opacityValue: '笔刷不透明度数值', opacityLabel: '笔刷不透明度', samples: '吸管取样', allLayers: '所有图层', activeLayer: '当前图层',
      eraserSize: '橡皮大小', eraserSizeValue: '橡皮大小数值', shortcuts: '快捷键', undo: '撤销', redo: '重做', transformTools: '变换工具', drawingToolbar: '绘画工具栏',
      brush: '笔刷', brushN: '笔刷 {n}', again: '{tool} · 再选一次打开设置', eraser: '橡皮', fill: '填充', fillTitle: '用笔刷颜色填充一个区域', eyedropper: '吸管',
      eyedropperTitle: '吸管 · 按住画布，松开时把那个颜色给笔刷', reference: '参考图', referenceTitle: '参考图 · 显示或隐藏', lasso: '套索', transform: '变换',
      view: '视图', viewTitle: '缩放和平移', clear: '清除', deselect: '取消选择', zoomOut: '缩小', zoomIn: '放大', pan: '平移', fit: '适应画布', brushSettings: '笔刷设置', eraserSettings: '橡皮设置',
      shape: '形状', shapeKind: '形状（{kind}）', shapeSettings: '形状设置', shapeSize: '形状线宽', shapeSizeValue: '形状线宽数值', shapeOpacity: '形状不透明度', shapeOpacityValue: '形状不透明度数值',
      fillShape: '填充形状', fillOn: '填充 · 开', fillOff: '填充 · 关', noInside: '直线没有内部可填充', filledKind: '已填充',
      line: '直线', square: '正方形', rectangle: '矩形', circle: '圆形', oval: '椭圆',
      ruler: '尺子', rulerTitle: '尺子 · 显示或隐藏；点按尺子来调整', flip: '翻转', flipTitle: '翻转 · 镜像显示画作，不改变它',
      flipped: '正在显示翻转后的画作。', unflipped: '正在显示原样的画作。', configureRuler: '调整尺子', closeRuler: '关闭尺子设置',
      rulerDone: '完成尺子', straightRuler: '直尺', circleRuler: '圆尺', ellipseRuler: '椭圆尺', rotate: '旋转', rotateLeft: '向左旋转', rotateRight: '向右旋转',
      rulerAngle: '尺子角度', level: '水平', length: '长度', diameter: '直径', width: '宽度', height: '高度', smaller: '更小', larger: '更大', hideRuler: '隐藏尺子' },
    'zh-Hant': { filled: '已填充。', noFill: '那裡沒有可填充的區域。', noSelection: '沒有選取任何內容。', picked: '已取色 {color}。', noPick: '那裡沒有可取的顏色。', empty: '畫布是空的。',
      penSize: '筆刷大小', penSizeValue: '筆刷大小數值', opacity: '不透明度', opacityValue: '筆刷不透明度數值', opacityLabel: '筆刷不透明度', samples: '滴管取樣', allLayers: '所有圖層', activeLayer: '目前圖層',
      eraserSize: '橡皮擦大小', eraserSizeValue: '橡皮擦大小數值', shortcuts: '快捷鍵', undo: '復原', redo: '重做', transformTools: '變形工具', drawingToolbar: '繪畫工具列',
      brush: '筆刷', brushN: '筆刷 {n}', again: '{tool} · 再選一次開啟設定', eraser: '橡皮擦', fill: '填充', fillTitle: '用筆刷顏色填充一個區域', eyedropper: '滴管',
      eyedropperTitle: '滴管 · 按住畫布，放開時把那個顏色給筆刷', reference: '參考圖', referenceTitle: '參考圖 · 顯示或隱藏', lasso: '套索', transform: '變形',
      view: '檢視', viewTitle: '縮放和平移', clear: '清除', deselect: '取消選取', zoomOut: '縮小', zoomIn: '放大', pan: '平移', fit: '符合畫布', brushSettings: '筆刷設定', eraserSettings: '橡皮擦設定',
      shape: '形狀', shapeKind: '形狀（{kind}）', shapeSettings: '形狀設定', shapeSize: '形狀線寬', shapeSizeValue: '形狀線寬數值', shapeOpacity: '形狀不透明度', shapeOpacityValue: '形狀不透明度數值',
      fillShape: '填滿形狀', fillOn: '填滿 · 開', fillOff: '填滿 · 關', noInside: '直線沒有內部可填滿', filledKind: '已填滿',
      line: '直線', square: '正方形', rectangle: '矩形', circle: '圓形', oval: '橢圓',
      ruler: '尺', rulerTitle: '尺 · 顯示或隱藏；點按尺來調整', flip: '翻轉', flipTitle: '翻轉 · 鏡像顯示畫作，不改變它',
      flipped: '正在顯示翻轉後的畫作。', unflipped: '正在顯示原樣的畫作。', configureRuler: '調整尺', closeRuler: '關閉尺的設定',
      rulerDone: '完成尺', straightRuler: '直尺', circleRuler: '圓尺', ellipseRuler: '橢圓尺', rotate: '旋轉', rotateLeft: '向左旋轉', rotateRight: '向右旋轉',
      rulerAngle: '尺的角度', level: '水平', length: '長度', diameter: '直徑', width: '寬度', height: '高度', smaller: '更小', larger: '更大', hideRuler: '隱藏尺' }
  }));
  let trace = $state.raw<[number, number][]>([]);
  let space = false, shift = false;
  let panTool = $state(false), transformTool = $state(false), fillTool = $state(false);
  /** The eyedropper is a momentary ability of the brush, shape or fill: armed, it samples while the pointer is down
   * (previewing the color on its icon and in a ring at the pointer) and on release gives the color to that tool. */
  let picking = $state<{ target: 'brush' | 'fill' | 'shape'; down: boolean; color?: string; at?: [number, number] }>();
  /** Sampling reads cached tiles of the composite, and runs at most once a frame; the ring follows every move. */
  let sampleTile: ((x: number, y: number) => string | undefined) | undefined;
  let pickFrame: number | undefined, pickLatest: { p: [number, number]; at: [number, number] } | undefined;
  let ring = $state<HTMLDivElement>();
  /** Until the player zooms or pans, the canvas keeps fitting the viewport (rotation, keyboards, resizes). */
  let userView = false;

  const tool = $derived(read(stateVersion, picking ? 'eyedropper' : panTool ? 'pan' : transformTool ? 'transform' : fillTool ? 'fill' : editor.state.tool) as CanvasTool);
  const selection = $derived(read(selectionVersion, editor.selection));
  const session = $derived(read(selectionVersion, revision, editor.transform));
  // The palette and recent colors are kept on this device (the same in every drawing), not in the drawing.
  editor.setConfig({ palette: loadPalette() });
  editor.setState({ recentColors: loadRecentColors() });
  const paletteColors = $derived(read(stateVersion, [...editor.doc.config.palette]));
  const recentColors = $derived(read(stateVersion, [...editor.state.recentColors]));
  const eyedropperSource = $derived(read(stateVersion, editor.state.eyedropper ?? 'all'));
  /** The eyedropper shows the color under the pointer only while sampling; otherwise its glass is hollow. */
  const eyedropperColor = $derived(picking?.down ? picking.color : undefined);
  $effect(() => { const recent = recentColors; untrack(() => saveRecentColors(recent)); });
  const canUndo = $derived(read(revision, selectionVersion, editor.canUndo)), canRedo = $derived(read(revision, selectionVersion, editor.canRedo));
  const zoomText = $derived(read(viewVersion, `${Math.round(view.zoom * 100)}%`));

  const off = editor.on((change) => {
    if (change === 'history' || change === 'content') revision++;
    if (change === 'state' || change === 'brushes' || change === 'references') stateVersion++;
    if (change === 'selection') selectionVersion++;
  });
  function redraw() { viewVersion++; renderer?.request(); }

  // ------------------------------------------------------------------ input
  type Gesture = { kind: 'paint' | 'pick' | 'fill' | 'lasso' | 'move' | 'resize' | 'quad'; origin: [number, number]; box?: Rect; corner?: string; quad?: Quad; handle?: string };
  let gesture: Gesture | undefined, pendingHandle: string | undefined;
  let pinchStart: { zoom: number; anchor: [number, number] } | undefined;
  const inside = ([x, y]: [number, number]) => x >= 0 && y >= 0 && x <= editor.width && y <= editor.height;
  function insideQuad(q: Quad, [x, y]: [number, number]) {
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4], cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (Math.abs(cross) < 1e-9) continue;
      if (!sign) sign = Math.sign(cross); else if (Math.sign(cross) !== sign) return false;
    }
    return true;
  }

  const input = new InputController({
    strokeBegin(point) {
      if (locked) return;
      const p = view.fromViewport(point.x, point.y), current = point.kind === 'pen' && tool === 'pan' ? editor.state.tool : tool;
      if (current === 'transform') {
        const quad = editor.transform?.quad;
        if (!quad) return;
        const xs = quad.map((c) => c[0]), ys = quad.map((c) => c[1]);
        const thin = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * view.zoom < 32;
        const grabbed = pendingHandle?.startsWith('edge:') && thin && insideQuad(quad, p) ? undefined : pendingHandle;
        if (grabbed || insideQuad(quad, p)) gesture = { kind: 'quad', origin: p, quad: quad.map((c) => [...c]) as Quad, handle: grabbed ?? 'move' };
        return;
      }
      if (current === 'lasso') {
        const sel = editor.selection, box = editor.floating?.box ?? sel?.rect;
        const within = box && p[0] >= box.x && p[0] <= box.x + box.width && p[1] >= box.y && p[1] <= box.y + box.height;
        if (sel && box && (pendingHandle?.startsWith('corner:') || within)) {
          if (!editor.transform && !editor.beginTransform()) return;
          const corner = pendingHandle?.startsWith('corner:') ? pendingHandle.slice(7) : undefined;
          gesture = { kind: corner ? 'resize' : 'move', origin: p, box: { ...editor.floating!.box }, corner };
        } else { editor.deselect(); gesture = { kind: 'lasso', origin: p }; trace = [p]; }
        return;
      }
      if (current === 'eyedropper' && picking) {
        if (!inside(p)) return;
        sampleTile = tileSampler();
        picking = { ...picking, down: true, color: sampleAt(p), at: [point.x, point.y] }; gesture = { kind: 'pick', origin: p };
        return;
      }
      if (current !== 'brush' && current !== 'eraser' && current !== 'shape' && current !== 'fill') return;
      if (!inside(p)) return;
      // Fills on release, so a second finger can still turn the touch into a pinch.
      if (current === 'fill') { gesture = { kind: 'fill', origin: p }; return; }
      if (editor.beginStroke(p[0], p[1], point.pressure, current)) gesture = { kind: 'paint', origin: p };
    },
    strokeMove(point) {
      const p = view.fromViewport(point.x, point.y);
      if (!gesture || gesture.kind === 'fill') return;
      if (gesture.kind === 'paint') editor.strokeTo(p[0], p[1], point.pressure, shift);
      else if (gesture.kind === 'pick') movePick(p, [point.x, point.y]);
      else if (gesture.kind === 'lasso') { const last = trace.at(-1)!; if (Math.hypot(p[0] - last[0], p[1] - last[1]) * view.zoom >= 1) trace = [...trace, p]; }
      else if (gesture.kind === 'quad') dragQuad(gesture, p);
      else resizeBox(gesture, p);
    },
    strokeEnd(point) {
      const current = gesture; gesture = undefined;
      if (!current) return;
      const p = view.fromViewport(point.x, point.y);
      if (current.kind === 'paint') { editor.strokeTo(p[0], p[1], point.pressure, shift); editor.endStroke(); }
      else if (current.kind === 'pick') { const color = sampleAt(p); stopPick(); finishPick(color); }
      // The area is read from the finished picture: teammates' and blindfolded strokes bound it too.
      else if (current.kind === 'fill') { notice = editor.fillAt(...current.origin, { image: finalImage(editor) }) === 'filled' ? t.filled : t.noFill; redraw(); }
      else if (current.kind === 'lasso') { editor.lasso(trace); trace = []; if (!editor.selection) notice = t.noSelection; }
      else if (current.kind === 'quad') dragQuad(current, p);
      else { resizeBox(current, p); editor.commitTransform(); }
    },
    strokeCancel() {
      const current = gesture; gesture = undefined; trace = [];
      if (current?.kind === 'paint') editor.cancelStroke();
      else if (current?.kind === 'pick') { stopPick(); if (picking) picking = { target: picking.target, down: false }; }
      else if (current?.kind === 'move' || current?.kind === 'resize') editor.cancelTransform();
      else if (current?.kind === 'quad' && current.quad) editor.setTransformQuad(current.quad);
    },
    pan(dx, dy) { userView = true; view.panBy(flipped ? -dx : dx, dy); redraw(); },
    pinch(phase, scale, x, y) {
      if (phase === 'begin') pinchStart = { zoom: view.zoom, anchor: view.fromViewport(x, y) };
      else if (phase === 'move' && pinchStart) { userView = true; view.anchor(pinchStart.anchor[0], pinchStart.anchor[1], view.mirrorX(x), y, pinchStart.zoom * scale); redraw(); }
      else pinchStart = undefined;
    },
    undo, redo
  }, { taps: false });
  let lastPenAt = 0;

  function resizeBox(g: Gesture, p: [number, number]) {
    const box = g.box!, dx = Math.round(p[0] - g.origin[0]), dy = Math.round(p[1] - g.origin[1]);
    if (g.kind === 'move') { editor.setTransform({ ...box, x: box.x + dx, y: box.y + dy }); return; }
    const west = g.corner!.endsWith('w'), north = g.corner!.startsWith('n');
    const x = west ? Math.min(box.x + dx, box.x + box.width - 1) : box.x, y = north ? Math.min(box.y + dy, box.y + box.height - 1) : box.y;
    editor.setTransform({ x, y, width: west ? box.x + box.width - x : Math.max(1, box.width + dx), height: north ? box.y + box.height - y : Math.max(1, box.height + dy) });
  }
  function dragQuad(g: Gesture, p: [number, number]) {
    const q = g.quad!, dx = p[0] - g.origin[0], dy = p[1] - g.origin[1], handle = g.handle!;
    if (handle === 'move') editor.setTransformQuad(translateQuad(q, dx, dy));
    else if (handle.startsWith('corner:')) { const corner = Number(handle.slice(7)); editor.setTransformQuad(moveCorner(q, corner, [q[corner][0] + dx, q[corner][1] + dy])); }
    else if (handle.startsWith('edge:')) editor.setTransformQuad(moveEdge(q, Number(handle.slice(5)), dx, dy));
    redraw();
  }

  function syncInputOptions() {
    input.options.panMode = space || panTool;
    input.options.smoothing = tool === 'brush' ? editor.currentBrush.smoothing : 0;
  }
  function pointer(event: PointerEvent, phase: 'down' | 'move' | 'up' | 'cancel') {
    if (!viewport) return;
    if (event.pointerType === 'pen') lastPenAt = Date.now();
    shift = event.shiftKey;
    if (phase === 'down') {
      if (event.button > 2) return;
      event.preventDefault();
      viewport.setPointerCapture(event.pointerId);
      const target = event.target as Element;
      const corner = target.getAttribute?.('data-raster-corner'), quadHandle = target.getAttribute?.('data-transform-handle');
      pendingHandle = quadHandle ?? (corner ? `corner:${corner}` : undefined);
      syncInputOptions();
    }
    if (phase === 'move' && (event.pointerType === 'pen' || event.pointerType === 'touch')) event.preventDefault();
    const rect = viewport.getBoundingClientRect();
    for (const sample of fromPointerEvents(event, rect, phase)) input.handle(sample);
    if (phase !== 'move') pendingHandle = undefined;
  }

  // ------------------------------------------------------------------ tools
  function undo() { if (gesture || locked) return; editor.undo(); redraw(); }
  function redo() { if (gesture || locked) return; editor.redo(); redraw(); }
  /** Commit any transform, cropping to the canvas (the drawing is sent as the canvas). */
  export function finishTransform() {
    if (editor.transform) editor.commitTransformSession(false);
    if (transformTool) { transformTool = false; redraw(); }
  }
  /** Samples the drawing through 128px tiles, each flattened once while the eyedropper is held. */
  function tileSampler() {
    const size = 128, tiles = new Map<number, { rect: Rect; data: Uint8ClampedArray }>();
    const node = editor.state.eyedropper === 'layer' ? editor.activeNode : undefined, columns = Math.ceil(editor.width / size);
    return (x: number, y: number) => {
      const px = Math.floor(x), py = Math.floor(y);
      if (px < 0 || py < 0 || px >= editor.width || py >= editor.height) return undefined;
      const tx = Math.floor(px / size), ty = Math.floor(py / size), key = ty * columns + tx;
      let tile = tiles.get(key);
      if (!tile) {
        const rect = { x: tx * size, y: ty * size, width: Math.min(size, editor.width - tx * size), height: Math.min(size, editor.height - ty * size) };
        tile = { rect, data: (node ? editor.flattenNode(node, rect) : editor.flatten(rect)).data };
        tiles.set(key, tile);
      }
      const i = ((py - tile.rect.y) * tile.rect.width + px - tile.rect.x) * 4, data = tile.data;
      if (!data[i + 3]) return undefined;
      return `#${[data[i], data[i + 1], data[i + 2]].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
    };
  }
  const sampleAt = (p: [number, number]) => inside(p) ? (sampleTile ?? ((x: number, y: number) => editor.sampleColor(x, y)))(p[0], p[1]) : undefined;
  function movePick(p: [number, number], at: [number, number]) {
    pickLatest = { p, at };
    // Move the ring now; the color under it catches up on the next frame.
    if (ring) { ring.style.left = `${at[0]}px`; ring.style.top = `${at[1]}px`; }
    pickFrame ??= requestAnimationFrame(() => {
      pickFrame = undefined;
      const latest = pickLatest;
      if (picking?.down && latest) picking = { ...picking, color: sampleAt(latest.p), at: latest.at };
    });
  }
  function stopPick() {
    if (pickFrame !== undefined) cancelAnimationFrame(pickFrame);
    pickFrame = undefined; pickLatest = undefined; sampleTile = undefined;
  }
  /** Lifting the eyedropper: the sampled color goes to the brush, and the tool it was armed from is active again. */
  function finishPick(color: string | undefined) {
    const target = picking?.target ?? 'brush';
    picking = undefined;
    if (color) { if (target === 'shape') editor.setPaint('shape', { color }); else setPaletteColor(color); notice = say(t.picked, { color }); }
    else notice = t.noPick;
    fillTool = target === 'fill';
    const back = target === 'shape' ? 'shape' : 'brush';
    if (editor.state.tool !== back) editor.setState({ tool: back });
    syncInputOptions();
  }
  async function chooseTool(next: CanvasTool) {
    input.interrupt();
    if (locked && next !== 'pan') return;
    const wasPicking = !!picking;
    picking = undefined;
    if (next === 'eyedropper') {
      // Pressing the eyedropper again puts it away.
      if (wasPicking) { syncInputOptions(); return; }
      finishTransform();
      panTool = false;
      picking = { target: fillTool ? 'fill' : editor.state.tool === 'shape' ? 'shape' : 'brush', down: false };
      syncInputOptions(); return;
    }
    const reselect = !wasPicking && !panTool && !transformTool && !fillTool && next === editor.state.tool;
    if (next === 'transform') {
      if (transformTool) return;
      panTool = false;
      if (!editor.beginTransformSession(false)) { notice = t.empty; return; }
      fillTool = false; rulerEditing = false; transformTool = true; notice = ''; redraw(); return;
    }
    finishTransform();
    if (next === 'pan') { panTool = !panTool; syncInputOptions(); return; }
    panTool = false;
    // The fill tool again goes back to the brush.
    if (next === 'fill') { fillTool = !fillTool; if (!fillTool) editor.setState({ tool: 'brush' }); syncInputOptions(); return; }
    fillTool = false;
    if (reselect && next === 'lasso') editor.setState({ tool: 'brush' });
    else if (reselect && (next === 'brush' || next === 'eraser' || next === 'shape')) void (next === 'brush' ? brushMenu : next === 'eraser' ? eraserMenu : shapeMenu)?.enter();
    else editor.setState({ tool: next });
    syncInputOptions();
  }
  /** The transform tool snaps; ⌘ or Ctrl tapped alone switches that, and held gives the opposite. */
  let snapping = $state<boolean>(true), inverted = $state<boolean>(false);
  const snaps = $derived(snapping !== inverted), snapKey = new SnapKey({ hold: (held) => { inverted = held; }, toggle: () => { if (transformTool) snapping = !snapping; } });
  onMount(() => snapKey.watch());
  /** Everything the transform toolbar does is worked out from the quad, so the angle also follows its handles. */
  const angle = $derived(read(selectionVersion, viewVersion, revision, editor.transform ? quadAngle(editor.transform.quad) : 0));
  function reshape(change: (quad: Quad, from: Rect) => Quad) {
    if (!editor.transform || gesture) return;
    editor.setTransformQuad(change(editor.transform.quad, editor.transform.from)); redraw();
  }
  /** Repaint after layers changed outside the editor's history (a teammate's strokes). */
  export function refresh() { renderer?.request(); }
  function toggleFlip() {
    input.interrupt();
    flipped = !flipped; view.mirrored = flipped;
    notice = flipped ? t.flipped : t.unflipped;
    redraw();
  }
  function toggleRuler() { input.interrupt(); if (!locked) rulerTool?.toggle(); }
  // ------------------------------------------------------------------ shapes
  const shapeKind = $derived(read(stateVersion, editor.state.shape ?? 'rectangle') as ShapeKind);
  const shapeFill = $derived(read(stateVersion, !!editor.state.shapeFill));
  const shapePaint = $derived(read(stateVersion, editor.paint('shape')));
  const shapeLabel = $derived(say(t.shapeKind, { kind: shapeFill && fillable(shapeKind) ? `${t[shapeKind]}, ${t.filledKind}` : t[shapeKind] }));
  function zoomBy(factor: number) { userView = true; view.zoomAt(view.zoom * factor); redraw(); }
  function fit() { userView = false; view.fit(); redraw(); }
  function clearSelection() { editor.clearSelection(); }

  // ------------------------------------------------------------------ brush & eraser
  let penSize = $state(editor.brushSize('brush')), eraserSize = $state(editor.brushSize('eraser'));
  let penOpacity = $state(Math.round((editor.state.brushOpacity ?? editor.currentBrush.opacity) * 100));
  $effect(() => { void stateVersion; untrack(() => {
    penSize = editor.brushSize('brush'); eraserSize = editor.brushSize('eraser');
    penOpacity = Math.round((editor.state.brushOpacity ?? editor.currentBrush.opacity) * 100);
  }); });
  $effect(() => { const size = penSize; untrack(() => { if (size !== editor.brushSize('brush')) editor.setState({ brushSize: size }); }); });
  $effect(() => { const size = eraserSize; untrack(() => { if (size !== editor.brushSize('eraser')) editor.setState({ eraserSize: size }); }); });
  $effect(() => { const value = penOpacity / 100; untrack(() => { if (Math.abs(value - (editor.state.brushOpacity ?? editor.currentBrush.opacity)) > 1e-6) editor.setState({ brushOpacity: value }); }); });
  const brushes = $derived(read(stateVersion, [...editor.brushes].map(([reference, brush]) => ({ reference, brush }))));
  const currentBrush = $derived(read(stateVersion, editor.currentBrush)), currentEraser = $derived(read(stateVersion, editor.currentEraser));
  const brushTypes = (kind: 'brush' | 'eraser') => brushes.filter(({ brush }) => kind === 'eraser' ? brush.eraser : !brush.eraser)
    .sort((a, b) => a.brush.name.localeCompare(b.brush.name, undefined, { numeric: true })).map(({ reference, brush }) => ({ reference, name: shortName(brush.name) }));
  /** Brush settings ("configure") edit an in-memory copy of the brush for this drawing. */
  function editBrush(kind: 'brush' | 'eraser', patch: Partial<Brush>) {
    const current = kind === 'eraser' ? editor.currentEraser : editor.currentBrush;
    let reference = kind === 'eraser' ? editor.state.eraser : editor.state.brush;
    if (!reference) { reference = `builtin:${current.name}`; editor.setState(kind === 'eraser' ? { eraser: reference } : { brush: reference }); }
    editor.addBrush(reference, sanitizeBrush({ ...current, ...patch }), editor.doc.brushes.includes(reference));
  }
  const brushRef = $derived(read(stateVersion, editor.state.brush)), eraserRef = $derived(read(stateVersion, editor.state.eraser));
  const shortName = (name: string) => name.replace(/^[a-z]\)\s*/, '');
  function chooseBrush(kind: 'brush' | 'eraser', reference: string) {
    const brush = editor.brushes.get(reference);
    if (!brush) return;
    if (!editor.doc.brushes.includes(reference)) editor.addBrush(reference, brush, true);
    editor.setState(kind === 'eraser' ? { eraser: reference, eraserSize: brush.size } : { brush: reference, brushSize: brush.size, brushOpacity: brush.opacity });
  }

  // ------------------------------------------------------------------ brush slots
  // Each slot is its own brush (color, type, size, opacity). The active slot follows every change to the
  // brush, and choosing a slot puts its brush back.
  const slotCount = $derived(brushSlotCount(slotSetting));
  const storedSlots = loadBrushSlots();
  let slots = $state<BrushSlot[]>(storedSlots.slots), activeSlot = $state(storedSlots.active);
  /** Each slot uses a palette slot (always one), so editing a palette color changes every slot on it. */
  const paletteOf = (index: number) => slots[index].palette ?? index;
  const selectedPalette = $derived(paletteOf(activeSlot));
  function applySlot(index: number) {
    const slot = slots[index], brush = slot.brush ? editor.brushes.get(slot.brush) : undefined;
    const reference = brush && !brush.eraser ? slot.brush : undefined;
    if (reference && brush && !editor.doc.brushes.includes(reference)) editor.addBrush(reference, brush, true);
    editor.setState({ color: editor.doc.config.palette[paletteOf(index)] ?? slot.color, brush: reference, brushSize: slot.size, brushOpacity: slot.opacity });
  }
  function selectPalette(index: number) {
    slots[activeSlot] = { ...slots[activeSlot], palette: index }; saveBrushSlots(slots, activeSlot);
    editor.setState({ color: editor.doc.config.palette[index] });
  }
  /** The color setter: the selected palette slot takes the color, and so does the brush. */
  function setPaletteColor(value: string) {
    const palette = [...editor.doc.config.palette]; palette[selectedPalette] = value;
    editor.setConfig({ palette }); savePalette(palette);
    editor.setState({ color: value });
  }
  function chooseSlot(index: number) {
    if (locked) return;
    if (index !== activeSlot) {
      input.interrupt(); activeSlot = index; applySlot(index); saveBrushSlots(slots, activeSlot);
      if (tool === 'brush') { syncInputOptions(); return; }
    }
    // The chosen slot again opens its settings; from another tool it switches to the brush.
    void chooseTool('brush');
  }
  // A lobby with fewer slots than the one chosen last time starts on the first.
  untrack(() => { if (activeSlot >= slotCount) activeSlot = 0; applySlot(activeSlot); });
  $effect(() => { void stateVersion; untrack(() => {
    const state = editor.state, slot = slots[activeSlot];
    const next: BrushSlot = { color: state.color, palette: slot.palette, brush: state.brush, size: state.brushSize, opacity: state.brushOpacity };
    if (slot.color === next.color && slot.brush === next.brush && slot.size === next.size && slot.opacity === next.opacity) return;
    slots[activeSlot] = next; saveBrushSlots(slots, activeSlot);
  }); });

  // ------------------------------------------------------------------ lifecycle
  onMount(() => {
    view.minimumVisible = min_box.value;
    renderer = new CanvasRenderer(canvas!, editor, view);
    let initialized = false;
    const resize = new ResizeObserver(() => {
      if (!viewport) return;
      const width = viewport.clientWidth, height = viewport.clientHeight;
      if (width !== view.viewportWidth || height !== view.viewportHeight) input.interrupt();
      renderer!.resize(width, height, devicePixelRatio || 1);
      if (width > 1 && height > 1 && (!initialized || !userView)) { initialized = true; view.fit(); }
      redraw();
    });
    resize.observe(viewport!);
    const keys = (event: KeyboardEvent) => {
      if ($active_input_frame !== frame) return;
      const target = event.target;
      if (event.isComposing || event.altKey || (target instanceof HTMLElement && (target.isContentEditable || target.matches('input,textarea,select')))) return;
      const key = event.key.toLowerCase(), primary = event.ctrlKey || event.metaKey;
      if (primary && key === 'b') {
        event.preventDefault(); event.stopImmediatePropagation(); if (event.repeat) return;
        void chooseTool('brush');
      } else if ((key === 'delete' || key === 'backspace') && editor.selection) { event.preventDefault(); clearSelection(); }
      else if (key === ' ' && document.activeElement === viewport) { event.preventDefault(); space = true; syncInputOptions(); }
    };
    const release = (event: KeyboardEvent) => { if (event.key === ' ') { space = false; syncInputOptions(); } };
    const blur = () => { space = false; input.interrupt(); };
    const move = (event: PointerEvent) => pointer(event, 'move'), up = (event: PointerEvent) => pointer(event, 'up'), cancel = (event: PointerEvent) => pointer(event, 'cancel');
    const wheel = (event: WheelEvent) => {
      const rect = viewport!.getBoundingClientRect();
      event.preventDefault(); input.interrupt(); userView = true;
      if (event.ctrlKey || event.metaKey || !event.shiftKey) view.zoomAt(view.zoom * Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * .01), view.mirrorX(event.clientX - rect.left), event.clientY - rect.top);
      else view.panBy(flipped ? event.deltaX : -event.deltaX, -event.deltaY);
      redraw();
    };
    const contextMenu = (event: MouseEvent) => event.preventDefault();
    // Two/three-finger taps undo/redo, ignoring palms near pen input.
    let touchTap: { count: number; start: number; points: Map<number, [number, number]>; moved: boolean } | undefined;
    const hasStylusTouch = (event: TouchEvent) => [...event.touches, ...event.changedTouches]
      .some((touch) => (touch as Touch & { touchType?: string }).touchType === 'stylus');
    const touchStart = (event: TouchEvent) => {
      if (Date.now() - lastPenAt < 500) { touchTap = undefined; return; }
      const fingers = [...event.touches].filter((touch) => (touch as Touch & { touchType?: string }).touchType !== 'stylus');
      if (fingers.length >= 2) touchTap = { count: Math.max(touchTap?.count ?? 0, fingers.length), start: touchTap?.start ?? performance.now(),
        points: new Map(fingers.map((touch) => [touch.identifier, [touch.clientX, touch.clientY]])), moved: touchTap?.moved ?? false };
    };
    const touchMove = (event: TouchEvent) => {
      // iPad Safari can expose Apple Pencil as a TouchEvent even when Pointer Events
      // are also available. Always keep that legacy path away from page scrolling.
      if (hasStylusTouch(event)) { event.preventDefault(); touchTap = undefined; return; }
      if (!touchTap) return;
      for (const touch of event.touches) { const origin = touchTap.points.get(touch.identifier); if (origin && Math.hypot(touch.clientX - origin[0], touch.clientY - origin[1]) > 8) touchTap.moved = true; }
    };
    const touchEnd = (event: TouchEvent) => {
      if (event.touches.length) return;
      const tap = touchTap; touchTap = undefined;
      if (!tap || tap.moved || performance.now() - tap.start >= 300 || Date.now() - lastPenAt < 500) return;
      input.interrupt(false);
      if (tap.count === 2) undo(); else if (tap.count === 3) redo();
    };
    const element = viewport!;
    element.addEventListener('touchstart', touchStart, { passive: true }); element.addEventListener('touchmove', touchMove, { passive: false });
    element.addEventListener('touchend', touchEnd, { passive: true });
    element.addEventListener('contextmenu', contextMenu); element.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', keys, true); window.addEventListener('keyup', release, true);
    window.addEventListener('pointermove', move, { capture: true, passive: false }); window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', cancel, true);
    window.addEventListener('blur', blur);
    // While drawing, nothing on the page highlights: no text or button selection, from strokes that run off the
    // canvas, long presses or double taps. Text fields (the guess chat) keep theirs.
    const typing = (target: EventTarget | null) => target instanceof Element && !!target.closest('input, textarea, [contenteditable="true"]');
    const noSelect = (event: Event) => { if (!typing(event.target)) event.preventDefault(); };
    const dropHighlight = () => {
      const selected = document.getSelection();
      if (selected && selected.rangeCount && !typing(selected.anchorNode instanceof Element ? selected.anchorNode : selected.anchorNode?.parentElement ?? null)) selected.removeAllRanges();
    };
    document.documentElement.classList.add('drawing');
    document.addEventListener('selectstart', noSelect, true);
    document.addEventListener('selectionchange', dropHighlight);
    Object.assign(element, { visualEditor: editor, visualView: view });
    return () => {
      resize.disconnect(); off(); renderer?.destroy();
      window.removeEventListener('keydown', keys, true); window.removeEventListener('keyup', release, true);
      window.removeEventListener('pointermove', move, true); window.removeEventListener('pointerup', up, true); window.removeEventListener('pointercancel', cancel, true);
      window.removeEventListener('blur', blur);
      document.documentElement.classList.remove('drawing');
      document.removeEventListener('selectstart', noSelect, true); document.removeEventListener('selectionchange', dropHighlight);
      element.removeEventListener('wheel', wheel); element.removeEventListener('contextmenu', contextMenu);
      element.removeEventListener('touchstart', touchStart); element.removeEventListener('touchmove', touchMove); element.removeEventListener('touchend', touchEnd);
    };
  });
  $effect(() => { if (locked) untrack(() => { input.interrupt(); picking = undefined; finishTransform(); rulerEditing = false; }); });

  const selectionBox = $derived(read(selectionVersion, viewVersion, editor.floating?.box ?? selection?.rect));
  const quad = $derived(read(selectionVersion, viewVersion, revision, transformTool ? editor.transform?.quad : undefined));
  // Overlays follow the canvas, mirrored with it.
  const transformStyle = $derived(read(viewVersion, flipped ? `translate(${view.viewportWidth - view.panX}px,${view.panY}px) scale(${-view.zoom},${view.zoom})` : `translate(${view.panX}px,${view.panY}px) scale(${view.zoom})`));
  const handle = $derived(read(viewVersion, 7 / view.zoom));
</script>

{#snippet eyedropperSettings()}
  <!-- Every drawing tool with a color shares the eyedropper and where it samples. -->
  <span class="stream-break" aria-hidden="true"></span>
  <span class="stream-label">{t.samples}</span>
  <Control glide onclick={() => editor.setState({ eyedropper: undefined })} aria-pressed={eyedropperSource === 'all'}>{t.allLayers}</Control>
  <Control glide onclick={() => editor.setState({ eyedropper: 'layer' })} aria-pressed={eyedropperSource === 'layer'}>{t.activeLayer}</Control>
{/snippet}

{#snippet brushPanel(kind: 'brush' | 'eraser')}
  {@const reference = kind === 'eraser' ? eraserRef : brushRef}
  {@const current = kind === 'eraser' ? currentEraser : currentBrush}
  <!-- size and opacity · palette and recent · color setter · brush types · (indented) configure -->
  <div class="tool-stream">
    {#if kind === 'brush'}
      <span class="pair"><span class="stream-label">{t.penSize}</span><NumberBox resizePause autoSelectAllContent bind:value={penSize} min={1} max={300} step={1} width="4ch" label={t.penSizeValue} /></span>
      <HorizontalSlider glide terminal bind:value={penSize} min={1} max={300} step={1} speed={40} label={t.penSize} />
      <span class="pair"><span class="stream-label">{t.opacity}</span><NumberBox resizePause autoSelectAllContent bind:value={penOpacity} min={1} max={100} step={1} width="4ch" label={t.opacityValue} format={(value) => `${value}%`} parse={(text) => parse_number(text, '%')} /></span>
      <HorizontalSlider glide terminal bind:value={penOpacity} min={1} max={100} step={1} speed={50} label={t.opacityLabel} />
      <span class="stream-break" aria-hidden="true"></span>
      <ColorPalette glide palette={paletteColors} selected={selectedPalette} recent={recentColors} onselect={selectPalette} onset={setPaletteColor} />
      {@render eyedropperSettings()}
    {:else}
      <span class="pair"><span class="stream-label">{t.eraserSize}</span><NumberBox resizePause autoSelectAllContent bind:value={eraserSize} min={1} max={500} step={1} width="4ch" label={t.eraserSizeValue} /></span>
      <HorizontalSlider glide terminal bind:value={eraserSize} min={1} max={500} step={1} speed={60} label={t.eraserSize} />
    {/if}
    <span class="stream-break" aria-hidden="true"></span>
    <BrushTypes {kind} types={brushTypes(kind)} current={reference ?? brushTypes(kind).find((type) => type.name === shortName(current.name))?.reference}
      onchoose={(next) => chooseBrush(kind, next)} />
    <BrushConfigure brush={current} name={shortName(current.name)} onedit={(patch) => editBrush(kind, patch)} />
  </div>
{/snippet}

{#snippet shapePanel()}
  <div class="tool-stream">
    <span class="stream-label">{t.shape}</span>
    {#each SHAPE_KINDS as shape (shape)}
      <Control glide terminal onclick={() => editor.setState({ shape })} aria-pressed={shapeKind === shape} aria-label={t[shape]}><ToolIcon name={shape} /></Control>
    {/each}
    <!-- Filled shapes are their inside alone; lines have none. -->
    <Control glide onclick={() => editor.setState({ shapeFill: shapeFill ? undefined : true })} aria-pressed={shapeFill && fillable(shapeKind)} disabled={!fillable(shapeKind)}
      aria-label={t.fillShape} title={fillable(shapeKind) ? (shapeFill ? t.fillOn : t.fillOff) : t.noInside}><ToolIcon name="shape-fill" /></Control>
    <span class="stream-break" aria-hidden="true"></span>
    <span class="pair"><span class="stream-label">{t.shapeSize}</span><NumberBox resizePause bind:value={() => shapePaint.size, (size) => editor.setPaint('shape', { size })} min={1} max={300} step={1} width="4ch" label={t.shapeSizeValue} /></span>
    <HorizontalSlider glide terminal bind:value={() => shapePaint.size, (size) => editor.setPaint('shape', { size })} min={1} max={300} step={1} speed={40} label={t.shapeSize} />
    <span class="pair"><span class="stream-label">{t.opacity}</span><NumberBox resizePause bind:value={() => Math.round(shapePaint.opacity * 100), (value) => editor.setPaint('shape', { opacity: value / 100 })} min={1} max={100} step={1} width="4ch" label={t.shapeOpacityValue} format={(value) => `${value}%`} parse={(text) => parse_number(text, '%')} /></span>
    <HorizontalSlider glide terminal bind:value={() => Math.round(shapePaint.opacity * 100), (value) => editor.setPaint('shape', { opacity: value / 100 })} min={1} max={100} step={1} speed={50} label={t.shapeOpacity} />
    <span class="stream-break" aria-hidden="true"></span>
    <!-- The shape draws in a palette color of its own; the setter changes only the shape's color. -->
    <ColorPalette glide palette={paletteColors} selected={paletteColors.indexOf(shapePaint.color)} value={paletteColors.includes(shapePaint.color) ? undefined : shapePaint.color} recent={recentColors}
      onselect={(index) => editor.setPaint('shape', { color: paletteColors[index] })} onset={(value) => editor.setPaint('shape', { color: value })} />
    {@render eyedropperSettings()}
  </div>
{/snippet}

<!-- Keyflow takes the keys, so the browser does not act on them too. The sheet shows only while the modifier is held. -->
<HoldLayer keys="mod" on_pressed_down={() => snapKey.down()} on_pressed_up={(event) => snapKey.up(event.cancelled)}>
  {#snippet children(held)}
    <section class="sheet" class:held aria-label={t.shortcuts} aria-hidden={!held}>
      <StaticButton keys="z" on_close={undo}>{t.undo}</StaticButton>
      <HoldLayer keys="shift"><StaticButton keys="z" on_close={redo}>{t.redo}</StaticButton></HoldLayer>
    </section>
  {/snippet}
</HoldLayer>
<div class="sketch">
  <div class="drawing-bar">
    <div class="drawing-tools" role="group" aria-label={transformTool ? t.transformTools : t.drawingToolbar}>
      {#if rulerEditing}
      <RulerBar bind:ruler onexit={() => { rulerEditing = false; }} onhide={() => rulerTool?.hide()}
        text={{ done: t.rulerDone, straight: t.straightRuler, circle: t.circleRuler, ellipse: t.ellipseRuler, rotate: t.rotate, rotateLeft: t.rotateLeft, rotateRight: t.rotateRight,
          angle: t.rulerAngle, level: t.level, length: t.length, diameter: t.diameter, width: t.width, height: t.height, smaller: t.smaller, larger: t.larger, hide: t.hideRuler }} />
      {@render steady?.()}
      {:else if transformTool}
      <TransformTools {angle} onturn={(to) => reshape((quad) => turnQuad(quad, to))} onsize={(axis, steps) => reshape((quad, from) => growQuad(from, quad, axis, steps, snaps))}
        onmove={(right, down) => reshape((quad) => nudgeQuad(quad, right, down, snaps))} snap={snaps} onsnap={() => { snapping = !snapping; }}
        onreset={() => reshape((_quad, from) => rectQuad(from))}
        onexit={() => { finishTransform(); syncInputOptions(); }}>{@render steady?.()}</TransformTools>
      {:else}
      {@render leading?.()}
      {@render steady?.()}
      <Control onclick={() => { void viewMenu?.enter(); }} aria-label={t.view} title={t.viewTitle}><ToolIcon name="settings" /></Control>
      {#each slots.slice(0, slotCount) as slot, index (index)}
        {@const slotColor = paletteColors[slot.palette ?? index] ?? slot.color}
        <Control glide onclick={() => chooseSlot(index)} aria-pressed={tool === 'brush' && activeSlot === index} aria-label={slotCount > 1 ? say(t.brushN, { n: index + 1 }) : t.brush}
          title={say(t.again, { tool: slotCount > 1 ? say(t.brushN, { n: index + 1 }) : t.brush })}><SlotIcon color={slotColor} /></Control>
      {/each}
      <Control glide onclick={() => { void chooseTool('shape'); }} aria-pressed={tool === 'shape'} aria-label={shapeLabel} title={say(t.again, { tool: shapeLabel })}><ToolIcon name={shapeKind} /></Control>
      <Control glide onclick={() => { void chooseTool('fill'); }} aria-pressed={tool === 'fill'} aria-label={t.fill} title={t.fillTitle}><ToolIcon name="fill" /></Control>
      <!-- While sampling, the eyedropper is a color preview, not a control. -->
      <Control glide onclick={() => { void chooseTool('eyedropper'); }} aria-pressed={!!picking} aria-label={t.eyedropper}
        class={picking?.down ? 'eyedropper-control sampling' : 'eyedropper-control'} title={t.eyedropperTitle}><EyedropperIcon color={eyedropperColor} /></Control>
      <!-- Reference panes float over the drawing; this shows or hides them all. -->
      <Control glide onclick={() => referenceTool?.toggle()} aria-pressed={!!referencesShown} aria-label={t.reference}
        title={t.referenceTitle}><ReferenceIcon /></Control>
      <!-- The ruler lies on the drawing; tap it to turn or size it. -->
      <Control glide onclick={toggleRuler} aria-pressed={!!ruler} aria-label={t.ruler} title={t.rulerTitle}><ToolIcon name="ruler" /></Control>
      <Control glide onclick={() => { void chooseTool('eraser'); }} aria-pressed={tool === 'eraser'} aria-label={t.eraser} title={say(t.again, { tool: t.eraser })}><ToolIcon name="eraser" /></Control>
      <Control onclick={() => { void chooseTool('lasso'); }} aria-pressed={tool === 'lasso'} aria-label={t.lasso}><ToolIcon name="lasso" /></Control>
      <Control glide onclick={() => { void chooseTool('transform'); }} aria-pressed={tool === 'transform'} aria-label={t.transform}><ToolIcon name="transform" /></Control>
      <Control glide onclick={toggleFlip} aria-pressed={flipped} aria-label={t.flip} title={t.flipTitle}><ToolIcon name="flip" /></Control>
      <Control bare onclick={undo} disabled={!canUndo || locked} aria-label={t.undo}><ToolIcon name="undo" /></Control>
      <Control bare onclick={redo} disabled={!canRedo || locked} aria-label={t.redo}><ToolIcon name="redo" /></Control>
      {@render trailing?.()}
      <!-- Contextual controls come last so they never move the shortcuts of the permanent tools. -->
      {#if selection && !locked}
        <Control onclick={clearSelection}>{t.clear}</Control><Control onclick={() => editor.deselect()}>{t.deselect}</Control>
      {/if}
      {/if}
      <span class="visually-hidden" role="status">{notice}</span>
    </div>

    <ToolPane label={t.view} bind:this={viewMenu}>
      {#snippet children()}
        <div class="tool-stream">
          <Control onclick={() => zoomBy(1 / 1.25)}>{t.zoomOut}</Control>
          <Control onclick={() => zoomBy(1.25)}>{t.zoomIn}</Control>
          <Control onclick={() => { void chooseTool('pan'); viewMenu?.exit(); }} aria-pressed={panTool}>{t.pan}</Control>
          <Control onclick={fit}>{t.fit}</Control>
          <span class="stream-label">{editor.width} × {editor.height} px · {zoomText}</span>
        </div>
      {/snippet}
    </ToolPane>
    <ToolPane persistent label={t.brushSettings} bind:this={brushMenu}>
      {#snippet children()}{@render brushPanel('brush')}{/snippet}
    </ToolPane>
    <ToolPane persistent label={t.eraserSettings} bind:this={eraserMenu}>
      {#snippet children()}{@render brushPanel('eraser')}{/snippet}
    </ToolPane>
    <ToolPane persistent label={t.shapeSettings} bind:this={shapeMenu}>
      {#snippet children()}{@render shapePanel()}{/snippet}
    </ToolPane>
  </div>

  <div class="raster-viewport" class:locked bind:this={viewport} role="img" aria-label="sketch canvas" tabindex="-1"
    onpointerdown={(event) => pointer(event, 'down')} onlostpointercapture={(event) => { if (!(event.buttons & 3) && !event.pressure) input.interrupt(); }}
    data-revision={revision} data-tool={tool}>
    <canvas class="visual-canvas" class:flipped bind:this={canvas}></canvas>
    <svg class="raster-selection" width="100%" height="100%" aria-hidden="true">
      <g style:transform={transformStyle} style:transform-origin="0 0">
        {#if trace.length}
          <polygon class="ants-under" points={trace.map((p) => p.join(',')).join(' ')} vector-effect="non-scaling-stroke" />
          <polygon class="ants" points={trace.map((p) => p.join(',')).join(' ')} vector-effect="non-scaling-stroke" />
        {/if}
        {#if quad}
          {@const points = quad.map((p) => p.join(',')).join(' ')}
          <polygon class="ants-under" {points} vector-effect="non-scaling-stroke" />
          <polygon class="ants transform-outline" {points} vector-effect="non-scaling-stroke" />
          {#each quad as corner, index}<rect class="handle" data-transform-handle={`corner:${index}`} x={corner[0] - handle} y={corner[1] - handle} width={handle * 2} height={handle * 2} vector-effect="non-scaling-stroke" />{/each}
          {#each [0, 1, 2, 3] as edge}{@const mid = edgeMidpoint(quad, edge)}<circle class="handle" data-transform-handle={`edge:${edge}`} cx={mid[0]} cy={mid[1]} r={handle} vector-effect="non-scaling-stroke" />{/each}
        {:else if selection && selectionBox}
          {@const path = selection.path.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ') + 'Z'}
          {#if !session}
            <path class="ants-under" d={path} vector-effect="non-scaling-stroke" />
            <path class="ants" d={path} vector-effect="non-scaling-stroke" />
          {/if}
          <rect class="selection-box" x={selectionBox.x} y={selectionBox.y} width={selectionBox.width} height={selectionBox.height} vector-effect="non-scaling-stroke" />
          {#each ['nw', 'ne', 'sw', 'se'] as corner}<circle class="handle" data-raster-corner={corner} cx={corner.endsWith('w') ? selectionBox.x : selectionBox.x + selectionBox.width} cy={corner.startsWith('n') ? selectionBox.y : selectionBox.y + selectionBox.height} r={handle + 1} vector-effect="non-scaling-stroke" />{/each}
        {/if}
      </g>
    </svg>
    {#if picking?.down && picking.at}
      <!-- The sampled color in a ring around the pointer: alternate segments over the canvas and over white. -->
      <div class="eyedropper-ring" bind:this={ring} aria-hidden="true" style:left={`${picking.at[0]}px`} style:top={`${picking.at[1]}px`}
        style:--sampled={picking.color ?? 'transparent'}>
        <div class="eyedropper-ring-fill"></div>
        <svg class="eyedropper-ring-dashes" viewBox="-30 -30 60 60">
          {#each [30, 20] as radius}<circle class="ants-under" r={radius} vector-effect="non-scaling-stroke" /><circle class="ring-dash" r={radius} vector-effect="non-scaling-stroke" />{/each}
        </svg>
      </div>
    {/if}
    <RulerTool bind:this={rulerTool} bind:ruler bind:editing={rulerEditing} {editor} {view} {viewVersion} disabled={locked} text={{ configure: t.configureRuler, close: t.closeRuler }} />
    <SharedReferenceTool bind:this={referenceTool} bind:visible={referencesShown} {editor} disabled={locked} onnotice={(message) => notice = message} />
  </div>
</div>

<style>
  .sketch { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
  .raster-viewport, .raster-viewport :global(*) { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .raster-viewport { position: relative; flex: 1 1 auto; min-height: 160px; overflow: hidden; touch-action: none; overscroll-behavior: contain;
    background: color-mix(in srgb, var(--primary) 8%, var(--background)); isolation: isolate; }
  .raster-viewport.locked { opacity: .6; }
  .sheet { position: fixed; z-index: 20; bottom: 40px; right: 10px; display: flex; flex-direction: column; padding: 8px 14px; border: 1px solid var(--tertiary); border-radius: 10px; background: var(--background); visibility: hidden; }
  .sheet.held { visibility: visible; }
  /* Sampling: the eyedropper keeps showing the picked color at full strength, and ignores the pointer. */
  .drawing-tools :global(.eyedropper-control.sampling) { pointer-events: none; }
  .drawing-tools :global(.eyedropper-control.sampling svg) { transform: scale(1.2); }
  .visual-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  /* Flip mirrors only what is shown; the renderer draws as ever. */
  .visual-canvas.flipped { transform: scaleX(-1); }
  .raster-selection { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
  /* Inner radius 2 min-box, ring 1 min-box wide: 8 segments alternate the color as is and the color over white. */
  .eyedropper-ring { position: absolute; width: calc(var(--min-box) * 6); height: calc(var(--min-box) * 6); translate: -50% -50%; pointer-events: none; z-index: 2; }
  .eyedropper-ring-fill { position: absolute; inset: 0; border-radius: 50%;
    background: linear-gradient(var(--sampled), var(--sampled)), repeating-conic-gradient(#fff 0 45deg, transparent 45deg 90deg);
    -webkit-mask: radial-gradient(circle closest-side, transparent calc(100% * 2 / 3), #000 calc(100% * 2 / 3));
    mask: radial-gradient(circle closest-side, transparent calc(100% * 2 / 3), #000 calc(100% * 2 / 3)); }
  .ants-under { fill: none; stroke: #fff; stroke-width: 4px; stroke-opacity: .9; }
  .ants { fill: rgb(28 126 214 / .08); stroke: #111; stroke-width: 2px; stroke-dasharray: 6 4; animation: ants .6s linear infinite; }
  .transform-outline { stroke: #1c7ed6; fill: rgb(28 126 214 / .05); }
  .selection-box { fill: none; stroke: #1c7ed6; stroke-width: 1.5px; }
  .handle { fill: #fff; stroke: #1c7ed6; stroke-width: 2px; pointer-events: all; cursor: grab; }
  @keyframes ants { to { stroke-dashoffset: -10; } }
  /* Dashed edges on both perimeters of the eyedropper ring, turning slowly. */
  .eyedropper-ring-dashes { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; animation: ring-turn 12s linear infinite; }
  .eyedropper-ring-dashes .ants-under { stroke-width: 3px; }
  .ring-dash { fill: none; stroke: #111; stroke-width: 1.5px; stroke-dasharray: 5 4; }
  @keyframes ring-turn { to { rotate: 360deg; } }
  @media (prefers-reduced-motion: reduce) { .ants, .eyedropper-ring-dashes { animation: none; } }
</style>
