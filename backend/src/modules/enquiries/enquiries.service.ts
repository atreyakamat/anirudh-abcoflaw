import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EnquirySource, EnquiryStatus, Prisma } from '@prisma/client';
import { PaginatedResultDto } from '../../common/dto/pagination.dto.js';
import { officeDay } from '../../common/utils/office-time.js';
import { phoneKey } from '../../common/utils/phone.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateOfficeEnquiryDto, EnquiryQueryDto, UpdateEnquiryDto } from './dto/enquiry.dto.js';

const PERSON = { select: { id: true, firstName: true, lastName: true } } as const;
const LABEL: Record<EnquiryStatus, string> = { NEW: 'new', CONTACTED: 'contacted', BOOKED: 'booked', CLOSED: 'closed' };
const OPEN: EnquiryStatus[] = [EnquiryStatus.NEW, EnquiryStatus.CONTACTED];

/** Everyone who asked for help, from their first message until they book or the office closes it. */
@Injectable()
export class EnquiriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ status, search, page, limit }: EnquiryQueryDto) {
    const contains = search?.trim() ? { contains: search.trim(), mode: 'insensitive' as const } : undefined;
    const where: Prisma.EnquiryWhereInput = {
      status,
      ...(contains ? { OR: [{ name: contains }, { email: contains }, { phone: contains }, { message: contains }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.enquiry.findMany({ where, include: { assignedTo: PERSON }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.enquiry.count({ where }),
    ]);
    return new PaginatedResultDto(items, total, page, limit);
  }

  /** What the office should look at first: nobody has answered it, or its follow-up day has come. */
  async waiting() {
    const due: Prisma.EnquiryWhereInput = { status: { in: OPEN }, followUpOn: { lte: officeDay() } };
    const [fresh, followUps, items] = await Promise.all([
      this.prisma.enquiry.count({ where: { status: EnquiryStatus.NEW } }),
      this.prisma.enquiry.count({ where: due }),
      this.prisma.enquiry.findMany({ where: { OR: [{ status: EnquiryStatus.NEW }, due] }, include: { assignedTo: PERSON }, orderBy: { createdAt: 'asc' }, take: 20 }),
    ]);
    return { fresh, followUps, items };
  }

  async get(id: string) {
    const enquiry = await this.prisma.enquiry.findUnique({
      where: { id },
      include: { assignedTo: PERSON, client: PERSON, activity: { include: { user: PERSON }, orderBy: { createdAt: 'asc' } } },
    });
    if (!enquiry) throw new NotFoundException('Enquiry not found');
    return enquiry;
  }

  /** People who can be given an enquiry or a task. Names only, because the staff list itself is for the admin. */
  team() {
    return this.prisma.user.findMany({ where: { isActive: true, deletedAt: null }, select: { ...PERSON.select, role: true }, orderBy: { firstName: 'asc' } });
  }

  receive(data: { name: string; email?: string; phone?: string; message: string }) {
    return this.prisma.enquiry.create({ data: { ...data, source: EnquirySource.WEBSITE } });
  }

  async create(userId: string, data: CreateOfficeEnquiryDto) {
    if (!data.email && !data.phone) throw new BadRequestException('Add a phone number or an email address, so the office can answer');
    return this.prisma.enquiry.create({ data: { ...data, activity: { create: { userId, text: 'Added by the office' } } } });
  }

  async update(id: string, userId: string, { followUpOn, ...changes }: UpdateEnquiryDto) {
    const before = await this.get(id);
    const day = followUpOn === undefined ? undefined : followUpOn === null ? null : new Date(`${followUpOn.slice(0, 10)}T00:00:00Z`);

    const said: string[] = [];
    if (changes.status && changes.status !== before.status) said.push(`Marked as ${LABEL[changes.status]}`);
    if (day !== undefined && day?.getTime() !== before.followUpOn?.getTime()) said.push(day ? `Follow up on ${day.toISOString().slice(0, 10)}` : 'Follow-up taken off');
    if (changes.assignedToId !== undefined && changes.assignedToId !== before.assignedToId) {
      const person = changes.assignedToId ? (await this.team()).find((member) => member.id === changes.assignedToId) : null;
      if (person === undefined) throw new BadRequestException('That person is not on the team');
      said.push(person ? `Given to ${person.firstName} ${person.lastName}` : 'Given to nobody');
    }

    await this.prisma.enquiry.update({
      where: { id },
      data: { ...changes, followUpOn: day, activity: { create: said.map((text) => ({ userId, text })) } },
    });
    return this.get(id);
  }

  async note(id: string, userId: string, text: string) {
    const { status } = await this.get(id);
    // Writing down what was said to someone is the first contact, so nobody has to remember a second button.
    await this.prisma.enquiry.update({
      where: { id },
      data: { ...(status === EnquiryStatus.NEW ? { status: EnquiryStatus.CONTACTED } : {}), activity: { create: { userId, text } } },
    });
    return this.get(id);
  }

  /** Ties the enquiry to a client record: one the office already has, or a new one made from the enquiry. */
  async toClient(id: string, userId: string) {
    const enquiry = await this.get(id);
    if (enquiry.client) return enquiry;

    const known = await this.findClient(enquiry.email, enquiry.phone);
    if (!known && !(enquiry.email && enquiry.phone)) throw new BadRequestException('A client record needs both a phone number and an email address. Add the missing one first.');
    const [firstName, ...rest] = enquiry.name.trim().split(/\s+/);
    const client = known ?? (await this.prisma.client.create({
      data: { firstName, lastName: rest.join(' ') || '-', email: enquiry.email!.toLowerCase(), phone: enquiry.phone! },
    }));
    await this.prisma.enquiry.update({
      where: { id },
      data: { clientId: client.id, activity: { create: { userId, text: known ? 'Linked to an existing client' : 'Client record made' } } },
    });
    return this.get(id);
  }

  private async findClient(email: string | null, phone: string | null) {
    if (email) {
      const byEmail = await this.prisma.client.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null } });
      if (byEmail) return byEmail;
    }
    const key = phone ? phoneKey(phone) : '';
    if (key.length < 10) return null;
    // Numbers are stored the way they were typed, so the last four digits narrow it down and the full key decides.
    const near = await this.prisma.client.findMany({ where: { phone: { endsWith: key.slice(-4) }, deletedAt: null } });
    return near.find((client) => phoneKey(client.phone) === key) ?? null;
  }
}
