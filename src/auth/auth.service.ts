import { secureEmit } from '../security/socket-delivery';
import * as bcrypt from 'bcrypt';
import { BadRequestException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { RegisterDto, UpdateUserDto, loginDto } from './dto';
import { JwtService } from '@nestjs/jwt';
import { OperatorRequest } from 'src/dto/operatorModel';
import { GetMeResponse } from './dto/response';
import { OperatorService } from 'src/operator/operator.service';
import { auth_error, operator_notfound, register_error } from 'src/dictonary';
import { SocketGateway } from 'src/app.gateway';
import { WsException } from '@nestjs/websockets';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private socket: SocketGateway,
  ) {}

  async login(data: loginDto, lang) {
    const { login, password } = data;
    let user = await this.prisma.operators.findFirst({
      where: { AND: { login: login } },
    });
    if (!user) throw new BadRequestException(auth_error[lang]);
    const md5 = crypto.createHash('md5').update(password).digest('hex');
    const valid = user.password.startsWith('$2') ? await bcrypt.compare(password, user.password) : md5 === user.password;
    if (!(user as any).enabled || !valid) {
      throw new BadRequestException('Invalid login or Password');
    }
    if (!user.password.startsWith('$2')) {
      user = await this.prisma.operators.update({ where: { id: user.id }, data: { password: await bcrypt.hash(password, 12) } });
    }
    await secureEmit(this.socket.server, user.socket_id, 'unautharization', { status: '401', message: 'Unautharization' });
    const access_token = await this.jwtSign({ user_id: user.id, name: user.first_name, role: user.role });
    return {
      success: true,
      data: {
        access_token,
      },
    };
  }

  async signup(data: RegisterDto, lang) {
    const { login, password } = data;
    let user = await this.prisma.operators.findFirst({
      where: { AND: { login: login } },
    });
    if (user) throw new BadRequestException(register_error[lang]);
    const isSignPassword = await bcrypt.hash(password, 12);
    user = await this.prisma.operators.create({
      data: { login: login, password: isSignPassword, lang: 'uz' },
    });
    let updateuser = await this.prisma.operators.update({
      where: { id: user.id },
      data: {
        first_name: 'Operator №' + user.id,
        last_name: 'Operator №' + user.id,
      },
      select: { login: true, password: true },
    });
    updateuser.password = password;
    return {
      success: true,
      message: '',
      data: null,
    };
  }

  async updateUser(id: number, data: UpdateUserDto) {
    const operator = await this.prisma.operators.findUnique({
      where: {
        id: id,
      },
    });

    if (!operator) {
      throw new HttpException(
        {
          success: false,
          message: 'Unexpected error',
          data: null,
        },
        404,
      );
    }

    await this.prisma.operators.update({
      where: {
        id: id,
      },
      data: {
        login: data?.login ?? operator?.login,
        password: data?.password ? await bcrypt.hash(data.password, 12) : operator?.password,
      },
    });
    return {
      success: true,
      message: '',
      data: null,
    };
  }

  async getme(user: OperatorRequest, lang) {
    let userInDb = await this.prisma.operators.findUnique({
      where: { id: user.user_id },
    });

    if (!userInDb) throw new BadRequestException(operator_notfound[lang]);

    let result: GetMeResponse = {
      id: userInDb.id,
      name: userInDb.first_name,
      photo: userInDb.image,
      login: userInDb.login,
    };

    return {
      success: true,
      message: '',
      data: result,
    };
  }

  private async jwtSign(payload: object): Promise<String> {
    return await this.jwtService.signAsync(payload);
  }
}
