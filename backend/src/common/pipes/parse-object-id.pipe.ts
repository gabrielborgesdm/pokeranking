import { Injectable, NotFoundException, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';

/**
 * Rejects malformed MongoDB ids before they reach a query, where they would
 * otherwise surface as a 500 CastError. A malformed id can never match a
 * document, so it is reported with the resource's regular "not found" key.
 */
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  constructor(private readonly notFoundKey: string) {}

  transform(value: string): string {
    if (!isValidObjectId(value)) {
      throw new NotFoundException({
        key: this.notFoundKey,
        args: { id: value },
      });
    }
    return value;
  }
}
