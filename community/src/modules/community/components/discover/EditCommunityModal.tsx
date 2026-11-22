"use client";

import CommunityGroupFormDialog from "./CommunityGroupFormDialog";
import type { CommunityGroupSummary } from "@/modules/community/types";

interface EditCommunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData: CommunityGroupSummary;
}

export default function EditCommunityModal(props: EditCommunityModalProps) {
  return <CommunityGroupFormDialog mode="edit" {...props} />;
}
