import { Body, Controller, Post } from "@nestjs/common";
import { SupportService } from "./support.service";
import { ContactDto } from "./dto/contact.dto";
import { Public } from "../common/decorators/public.decorator";

@Controller("support")
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @Public()
  @Post("contact")
  contact(@Body() dto: ContactDto) {
    return this.supportService.submitContact(dto);
  }
}
