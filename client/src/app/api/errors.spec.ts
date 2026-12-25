import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { failure } from '../../testing/app';
import { formErrors, messageOf } from './errors';

describe('messageOf', () => {
  it.each([
    [0, 'Pantoum cannot be reached right now. Please try again in a moment.'],
    [502, 'Pantoum cannot be reached right now. Please try again in a moment.'],
    [401, 'You are not logged in any more. Please log in and try again.'],
    [403, 'You are not allowed to do that.'],
    [404, 'This is gone. Maybe its author has deleted it.'],
    [429, 'That was a bit much. Please wait a minute and try again.'],
    [500, 'Something went wrong. Please try again.'],
  ])('explains a status of %i', (status, message) => {
    expect(messageOf(failure(status))).toBe(message);
  });

  it('repeats what the server has to say about the input', () => {
    expect(messageOf(failure(422, { message: 'The title is too long.' }))).toBe(
      'The title is too long.',
    );
  });

  it('does not bother anybody with bugs', () => {
    expect(messageOf(new TypeError('x is undefined'))).toBe(
      'Something went wrong. Please try again.',
    );
  });
});

describe('formErrors', () => {
  const make = () => TestBed.runInInjectionContext(() => form(signal({ title: '', tags: '' })));

  it('puts messages next to the fields that they are about', () => {
    const fields = make();
    const error = failure(422, {
      message: 'The title is too long. (and 1 more error)',
      errors: { title: ['The title is too long.'], 'tags.2': ['This tag is too long.'] },
    });
    expect(formErrors(error, fields)).toEqual([
      { kind: 'server', message: 'The title is too long.', fieldTree: fields.title },
      { kind: 'server', message: 'This tag is too long.', fieldTree: fields.tags },
    ]);
  });

  it('shows everything else for the whole form', () => {
    const fields = make();
    expect(formErrors(failure(422, { errors: { captcha: ['Are you a robot?'] } }), fields)).toEqual(
      [{ kind: 'server', message: 'Are you a robot?' }],
    );
    expect(formErrors(failure(403), fields)).toEqual([
      { kind: 'server', message: 'You are not allowed to do that.' },
    ]);
  });
});
