import { router } from 'expo-router';
import { ENQUIRY_SOURCE, ENQUIRY_STATUS } from '../lib/flow';
import { friendlyDate, when } from '../lib/format';
import type { Enquiry } from '../lib/types';
import { Badge, Row } from './core';

export function EnquiryRow({ enquiry }: { enquiry: Enquiry }) {
  const open = enquiry.status === 'NEW' || enquiry.status === 'CONTACTED';
  const details = [ENQUIRY_SOURCE[enquiry.source], when(enquiry.createdAt), open && enquiry.followUpOn ? `follow up ${friendlyDate(enquiry.followUpOn).toLowerCase()}` : '', enquiry.assignedTo?.firstName ?? ''];
  return (
    <Row
      title={enquiry.name} subtitle={details.filter(Boolean).join(', ')} note={enquiry.message}
      right={<Badge {...ENQUIRY_STATUS[enquiry.status]} />}
      onPress={() => router.push({ pathname: '/staff/enquiry/[id]', params: { id: enquiry.id } })}
    />
  );
}
