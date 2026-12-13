import { SegmentedControl } from '@miolo/ui';
import styles from './workflow.module.css';
import type * as WorkflowTypes from '../../types/workflow.types';
import type * as ContractsTypes from '@miolo/contracts';

const WORKFLOW_BOX_CHATS = [
  { value: 'main', label: 'Main chat' },
  { value: 'new', label: 'New chat each run' },
];

interface WorkflowBoxChatProps {
  node: Extract<ContractsTypes.WorkflowNode, { kind: 'bot' }>;
  actions: WorkflowTypes.WorkflowBoxActions;
}

export function WorkflowBoxChat({ node, actions }: WorkflowBoxChatProps) {
  return (
    <div className={`${styles.chat} nodrag`}>
      <SegmentedControl
        label="Works in"
        options={WORKFLOW_BOX_CHATS}
        value={node.chat}
        onValueChange={(chat) => actions.change({ ...node, chat: chat === 'new' ? 'new' : 'main' })}
      />
    </div>
  );
}
