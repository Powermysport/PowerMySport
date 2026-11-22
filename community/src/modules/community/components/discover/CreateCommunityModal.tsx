"use client";

import CommunityGroupFormDialog from "./CommunityGroupFormDialog";

interface CreateCommunityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreateCommunityModal(props: CreateCommunityModalProps) {
  return <CommunityGroupFormDialog mode="create" {...props} />;
}
