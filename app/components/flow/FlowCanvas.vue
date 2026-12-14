<template>
  <div class="flow-canvas-wrapper">
    <VueFlow
      ref="vueFlowRef"
      :nodes="nodes"
      :edges="edges"
      :node-types="nodeTypes"
      :fit-view-on-init="true"
      class="vue-flow-container"
      :nodes-draggable="false"
      :nodes-connectable="false"
      :elements-selectable="true"
      :pan-on-drag="true"
      :zoom-on-scroll="true"
      :zoom-on-pinch="true"
      :min-zoom="0.2"
      :max-zoom="2"
      @pane-ready="handlePaneReady"
    >
      <Background :variant="BackgroundVariant.Dots" :gap="20" :size="1" />
      <Controls :show-interactive="false" />
      <MiniMap v-if="nodes.length > 6" pannable zoomable />
    </VueFlow>
  </div>
</template>

<script setup lang="ts">
import { VueFlow } from '@vue-flow/core';
import { Background, BackgroundVariant } from '@vue-flow/background';
import { Controls } from '@vue-flow/controls';
import { MiniMap } from '@vue-flow/minimap';
import { FlowStepNode } from '#components';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import '@vue-flow/minimap/dist/style.css';
import '~/assets/css/vue-flow.css';
import type { FlowStep, FlowDefinition, FlowStepAddContext } from '~/types/flow';
import {
  NODE_SPACING_X, CENTER_Y, START_X, BRANCH_OFFSET_Y,
  EDGE_STYLE_DEFAULT, EDGE_STYLE_TRUE, EDGE_STYLE_FALSE,
  EDGE_STYLE_TRUE_DASHED, EDGE_STYLE_FALSE_DASHED,
  EDGE_LABEL_STYLE_TRUE, EDGE_LABEL_STYLE_FALSE,
} from '~/utils/flow.constants';

interface ExecutionOverlay {
  status: 'pending' | 'running' | 'completed' | 'failed';
  completedSteps?: string[];
  currentStep?: string;
  error?: { message?: string };
}

interface Props {
  flow: FlowDefinition | null;
  steps: FlowStep[];
  reordering?: boolean;
  executionOverlay?: ExecutionOverlay | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  selectStep: [step: FlowStep | null];
  addStep: [context?: FlowStepAddContext];
  moveStep: [stepId: string | number, direction: number];
}>();

const vueFlowRef = ref<any>(null);
const hasFitted = ref(false);

function getTriggerInfo(flow: any): string {
  const triggers = flow?.triggers || [];
  if (!triggers.length) return 'Code trigger only';
  return triggers
    .filter((t: any) => t.isEnabled)
    .map((t: any) => {
      if (t.type === 'schedule') return `Cron: ${t.config?.cron || 'not set'}`;
      if (t.type === 'event') return `Event: ${t.tableEvent || '?'} on ${t.tableName || t.table?.name || '#' + t.table}`;
      if (t.type === 'webhook') return `Webhook: ${t.config?.method || 'All methods'} ${t.routePath || t.route?.path || '#' + t.route}`;
      return t.type;
    })
    .join(' · ') || 'Code trigger only';
}

function getStepIdentity(step: any): string {
  const raw = step?.id ?? step?._id;
  return raw !== undefined && raw !== null ? String(raw) : String(step?.key ?? '');
}

function getStepParentIdentity(step: any): string | null {
  const raw = step?.parentId ?? step?.parent?.id ?? step?.parent?._id ?? null;
  return raw !== undefined && raw !== null && raw !== '' ? String(raw) : null;
}

const nodeTypes = markRaw({
  flowStep: markRaw({
    props: ['data', 'id', 'selected'],
    setup(nodeProps: any) {
      return () => h(FlowStepNode, {
        data: nodeProps.data,
        selected: nodeProps.selected,
        disabled: props.reordering,
        onClick: () => {
          if (nodeProps.data.stepType === 'add') {
            emit('addStep', nodeProps.data._addContext || undefined);
          } else if (nodeProps.data.stepType === 'trigger') {
            emit('selectStep', null);
          } else {
            const step = props.steps.find(s =>
              getStepIdentity(s) === String(nodeProps.data.stepId) || s.key === nodeProps.data.label
            );
            if (step) emit('selectStep', step);
          }
        },
        onMoveUp: () => {
          if (nodeProps.data.stepId) emit('moveStep', nodeProps.data.stepId, -1);
        },
        onMoveDown: () => {
          if (nodeProps.data.stepId) emit('moveStep', nodeProps.data.stepId, 1);
        },
      });
    },
  }),
});

function getStepExecStatus(stepKey: string): 'completed' | 'failed' | 'running' | 'skipped' | null {
  const overlay = props.executionOverlay;
  if (!overlay) return null;
  if (overlay.completedSteps?.includes(stepKey)) return 'completed';
  if (overlay.status === 'failed' && overlay.currentStep === stepKey) return 'failed';
  if (overlay.status === 'running' && overlay.currentStep === stepKey) return 'running';
  if (overlay.status === 'completed' || overlay.status === 'failed') {
    if (!overlay.completedSteps?.includes(stepKey)) return 'skipped';
  }
  return null;
}

function makeStepNode(step: any, x: number, y: number, isFirst = false, isLast = false) {
  const stepId = getStepIdentity(step);
  return {
    id: `step-${stepId}`,
    type: 'flowStep',
    position: { x, y },
    data: {
      stepId: step?.id ?? step?._id ?? stepId,
      label: step.key,
      stepType: step.type,
      timeout: step.timeout,
      onError: step.onError,
      retryAttempts: step.retryAttempts,
      enabled: step.isEnabled !== false,
      branch: step.branch || null,
      parentId: getStepParentIdentity(step),
      execStatus: getStepExecStatus(step.key),
      execError: props.executionOverlay?.status === 'failed' && props.executionOverlay?.currentStep === step.key ? props.executionOverlay?.error?.message : null,
      isFirst,
      isLast,
    },
    draggable: false,
    selectable: true,
  };
}

interface BranchMetrics {
  widthSlots: number;
  upUnits: number;
  downUnits: number;
}

const graphLayout = computed(() => {
  const sorted = [...props.steps].sort((a, b) => (a.stepOrder || 0) - (b.stepOrder || 0));
  const rootSteps = sorted.filter((s) => !getStepParentIdentity(s));
  const getChildren = (parentId: string, branch: string) =>
    sorted.filter((s) => getStepParentIdentity(s) === parentId && s.branch === branch);

  function measureSequence(sequence: any[], visited: Set<string>): BranchMetrics {
    let widthSlots = 0;
    let upUnits = 0;
    let downUnits = 0;

    for (const step of sequence) {
      if (!step) continue;
      const stepId = getStepIdentity(step);
      if (visited.has(stepId)) continue;
      visited.add(stepId);
      widthSlots += 1;

      if (step.type === 'condition') {
        const trueMetrics = measureSequence(getChildren(stepId, 'true'), new Set(visited));
        const falseMetrics = measureSequence(getChildren(stepId, 'false'), new Set(visited));
        const branchWidth = Math.max(trueMetrics.widthSlots + 1, falseMetrics.widthSlots + 1);
        widthSlots += branchWidth;
        upUnits = Math.max(upUnits, 1 + trueMetrics.downUnits + trueMetrics.upUnits);
        downUnits = Math.max(downUnits, 1 + falseMetrics.upUnits + falseMetrics.downUnits);
      }
    }

    return { widthSlots, upUnits, downUnits };
  }

  const outNodes: any[] = [];
  const outEdges: any[] = [];
  const executing = props.executionOverlay?.status === 'running';
  const layoutVisited = new Set<string>();

  function layoutSequence(
    sequence: any[],
    startX: number,
    centerY: number,
    tailTargetId: string,
    tailAddContext: FlowStepAddContext | undefined,
    edgeColorStyle: Record<string, any>,
    edgeDashedStyle: Record<string, any>,
    firstEdgeLabel?: string,
    firstEdgeLabelStyle?: Record<string, any>,
    initialSourceId?: string,
  ): number {
    let currentX = startX;
    let prevNodeId = initialSourceId ?? null;
    const renderableSteps = sequence.filter((s) => {
      if (!s) return false;
      const id = getStepIdentity(s);
      if (layoutVisited.has(id)) return false;
      layoutVisited.add(id);
      return true;
    });

    for (let idx = 0; idx < renderableSteps.length; idx++) {
      const step = renderableSteps[idx];
      const stepId = getStepIdentity(step);
      const stepNodeId = `step-${stepId}`;
      outNodes.push(makeStepNode(step, currentX, centerY, idx === 0, idx === renderableSteps.length - 1));

      if (prevNodeId) {
        outEdges.push({
          id: `edge-${prevNodeId}-${stepNodeId}`,
          source: prevNodeId,
          target: stepNodeId,
          type: 'smoothstep',
          animated: executing,
          ...(idx === 0 && firstEdgeLabel ? {
            label: firstEdgeLabel,
            labelStyle: firstEdgeLabelStyle,
            labelBgStyle: { fill: 'var(--surface-default)', fillOpacity: 0.9 },
          } : {}),
          style: edgeColorStyle,
        });
      }

      currentX += NODE_SPACING_X;

      if (step.type === 'condition') {
        const trueChildren = getChildren(stepId, 'true');
        const falseChildren = getChildren(stepId, 'false');
        const trueMetrics = measureSequence(trueChildren, new Set(layoutVisited));
        const falseMetrics = measureSequence(falseChildren, new Set(layoutVisited));

        const trueBranchY = centerY - (1 + trueMetrics.downUnits) * BRANCH_OFFSET_Y;
        const falseBranchY = centerY + (1 + falseMetrics.upUnits) * BRANCH_OFFSET_Y;

        const trueLastOrder = trueChildren.length > 0 ? trueChildren[trueChildren.length - 1]!.stepOrder : 0;
        const falseLastOrder = falseChildren.length > 0 ? falseChildren[falseChildren.length - 1]!.stepOrder : 0;

        const trueEndX = layoutSequence(
          trueChildren,
          currentX,
          trueBranchY,
          `add-true-${stepId}`,
          { parentId: step?.id ?? step?._id ?? stepId, branch: 'true', afterOrder: trueLastOrder },
          EDGE_STYLE_TRUE,
          EDGE_STYLE_TRUE_DASHED,
          'true',
          EDGE_LABEL_STYLE_TRUE,
          stepNodeId,
        );

        const falseEndX = layoutSequence(
          falseChildren,
          currentX,
          falseBranchY,
          `add-false-${stepId}`,
          { parentId: step?.id ?? step?._id ?? stepId, branch: 'false', afterOrder: falseLastOrder },
          EDGE_STYLE_FALSE,
          EDGE_STYLE_FALSE_DASHED,
          'false',
          EDGE_LABEL_STYLE_FALSE,
          stepNodeId,
        );

        currentX = Math.max(trueEndX, falseEndX);
      }

      prevNodeId = stepNodeId;
    }

    outNodes.push({
      id: tailTargetId,
      type: 'flowStep',
      position: { x: currentX, y: centerY },
      data: {
        label: 'Add step',
        stepType: 'add',
        ...(tailAddContext ? { _addContext: tailAddContext } : {}),
      },
      draggable: false,
      selectable: true,
    });

    if (prevNodeId) {
      outEdges.push({
        id: `edge-${prevNodeId}-${tailTargetId}`,
        source: prevNodeId,
        target: tailTargetId,
        type: 'smoothstep',
        animated: false,
        ...(renderableSteps.length === 0 && firstEdgeLabel ? {
          label: firstEdgeLabel,
          labelStyle: firstEdgeLabelStyle,
          labelBgStyle: { fill: 'var(--surface-default)', fillOpacity: 0.9 },
        } : {}),
        style: tailAddContext ? edgeDashedStyle : { ...EDGE_STYLE_DEFAULT, strokeDasharray: '6 4' },
      });
    }

    return currentX + NODE_SPACING_X;
  }

  outNodes.push({
    id: 'trigger',
    type: 'flowStep',
    position: { x: START_X, y: CENTER_Y },
    data: {
      label: 'TRIGGER',
      stepType: 'trigger',
      triggerInfo: getTriggerInfo(props.flow),
    },
    draggable: false,
    selectable: true,
  });

  layoutSequence(
    rootSteps,
    START_X + NODE_SPACING_X,
    CENTER_Y,
    'add-step',
    undefined,
    EDGE_STYLE_DEFAULT,
    EDGE_STYLE_DEFAULT,
    undefined,
    undefined,
    'trigger',
  );

  return { nodes: outNodes, edges: outEdges };
});

const nodes = computed(() => graphLayout.value.nodes);
const edges = computed(() => graphLayout.value.edges);

async function fitCanvas() {
  await nextTick();
  try {
    vueFlowRef.value?.fitView?.({ padding: 0.25, duration: 300, maxZoom: 1.2 });
  } catch {}
}

async function handlePaneReady() {
  if (!hasFitted.value && vueFlowRef.value) {
    await fitCanvas();
    hasFitted.value = true;
  }
}

watch(() => nodes.value.length, async () => {
  if (vueFlowRef.value) {
    await fitCanvas();
  }
});
</script>

<style scoped>
.flow-canvas-wrapper {
  width: 100%;
  height: 100%;
  min-height: 350px;
  border-radius: var(--radius-panel);
  overflow: hidden;
  border: 1px solid var(--border-default);
  background: var(--surface-default);
}

.flow-canvas-wrapper :deep(.vue-flow__node) {
  padding: 0 !important;
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  z-index: 10 !important;
}

.flow-canvas-wrapper :deep(.vue-flow__edges) {
  z-index: 1 !important;
}

.flow-canvas-wrapper :deep(.vue-flow__edge-path) {
  transition: stroke var(--duration-base) var(--ease-standard);
}

@media (hover: hover) and (pointer: fine) and (min-width: 1024px) {
  .flow-canvas-wrapper :deep(.vue-flow__edge:hover .vue-flow__edge-path) {
    stroke-width: 2.5;
  }
}

.flow-canvas-wrapper :deep(.vue-flow__minimap) {
  border-radius: var(--radius-subcontrol) !important;
  overflow: hidden;
  border: 1px solid var(--border-default) !important;
  background: var(--surface-default) !important;
  box-shadow: var(--shadow-sm) !important;
}

.flow-canvas-wrapper :deep(.vue-flow__minimap-mask) {
  fill: color-mix(in srgb, var(--md-primary) 8%, transparent) !important;
}

.flow-canvas-wrapper :deep(.vue-flow__controls) {
  border-radius: var(--radius-subcontrol) !important;
  overflow: hidden;
  border: 1px solid var(--border-default) !important;
  box-shadow: var(--shadow-sm) !important;
}

.flow-canvas-wrapper :deep(.vue-flow__controls-button) {
  background: var(--surface-default) !important;
  border-bottom: 1px solid var(--border-subtle) !important;
  color: var(--text-secondary) !important;
  transition:
    background-color var(--duration-fast) var(--ease-standard),
    color var(--duration-fast) var(--ease-standard) !important;
}

@media (hover: hover) and (pointer: fine) and (min-width: 1024px) {
  .flow-canvas-wrapper :deep(.vue-flow__controls-button:hover) {
    background: var(--surface-muted) !important;
    color: var(--text-primary) !important;
  }
}

.flow-canvas-wrapper :deep(.vue-flow__controls-button:last-child) {
  border-bottom: none !important;
}

.flow-canvas-wrapper :deep(.vue-flow__background) {
  color: var(--border-subtle) !important;
}
</style>
