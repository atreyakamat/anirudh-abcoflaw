import { Injectable, NotFoundException } from '@nestjs/common';
import { User, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaginationDto, PaginatedResultDto, SortableDto, FilterableDto } from '../../common/dto/pagination.dto.js';
import * as bcrypt from 'bcrypt';

/** A user as exposed over the API: never includes the password hash. */
export type PublicUser = Omit<User, 'password'>;

export function toPublicUser({ password: _password, ...user }: User): PublicUser {
  return user;
}

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll(
    pagination: PaginationDto & SortableDto & FilterableDto,
  ): Promise<PaginatedResultDto<PublicUser>> {
    const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc', search } = pagination;

    const where: any = {
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { username: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return new PaginatedResultDto(items.map(toPublicUser), total, page, limit);
  }

  private async findActive(id: string): Promise<User> {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findOne(id: string): Promise<PublicUser> {
    return toPublicUser(await this.findActive(id));
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async create(data: {
    email: string;
    username: string;
    password: string;
    firstName: string;
    lastName: string;
    role: UserRole;
  }): Promise<PublicUser> {
    const hashedPassword = await bcrypt.hash(data.password, 10);

    const user = await this.prisma.user.create({
      data: {
        ...data,
        password: hashedPassword,
      },
    });
    return toPublicUser(user);
  }

  async update(
    id: string,
    data: Partial<{
      email: string;
      firstName: string;
      lastName: string;
      role: UserRole;
      isActive: boolean;
    }>,
  ): Promise<PublicUser> {
    await this.findActive(id); // Verify exists

    const user = await this.prisma.user.update({
      where: { id },
      data,
    });
    if (data.isActive === false) {
      // Deactivating an account must also end its sessions.
      await this.prisma.refreshToken.updateMany({ where: { userId: id }, data: { isRevoked: true } });
    }
    return toPublicUser(user);
  }

  async updatePassword(id: string, newPassword: string): Promise<void> {
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { password: hashedPassword } }),
      // A reset must end every existing session for that account.
      this.prisma.refreshToken.updateMany({ where: { userId: id }, data: { isRevoked: true } }),
    ]);
  }

  async softDelete(id: string): Promise<void> {
    await this.findActive(id);

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } }),
      this.prisma.refreshToken.updateMany({ where: { userId: id }, data: { isRevoked: true } }),
    ]);
  }
}
