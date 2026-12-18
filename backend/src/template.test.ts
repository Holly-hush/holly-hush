import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The confirmation email is defined in template.yaml. Cognito refuses a message with no {####} (or one that is too
// long) only at deploy time, so check the rules here where a mistake is cheap to find.
const template = readFileSync(new URL('../../template.yaml', import.meta.url), 'utf8').replace(/\r\n/g, '\n')

function emailMessage(): string {
  const match = /EmailMessage: \|\n((?: {10}.*\n|\n)+)/.exec(template)
  if (!match?.[1]) throw new Error('EmailMessage block not found in template.yaml')
  return match[1]
    .split('\n')
    .map((line) => line.slice(10))
    .join('\n')
    .trim()
}

describe('confirmation email in template.yaml', () => {
  it('has exactly one code placeholder and fits Cognito\'s 20000 character limit', () => {
    const message = emailMessage()
    expect(message.match(/\{####\}/g)).toHaveLength(1)
    expect(message.length).toBeLessThan(20000)
  })

  it('is plain ASCII HTML with no scripts, remote images or links', () => {
    const message = emailMessage()
    expect(message).toMatch(/^<!DOCTYPE html>/)
    expect(/[^\x00-\x7f]/.test(message)).toBe(false)
    expect(message).not.toMatch(/<script|<img|<iframe|href=|src=/i)
  })

  it('uses a value CloudFormation accepts for the option, and has a subject', () => {
    // The only valid values are CONFIRM_WITH_CODE and CONFIRM_WITH_LINK. A wrong one passes every unit test and is
    // refused only at deploy time, so it is checked against the list here.
    const option = /DefaultEmailOption: (\S+)/.exec(template)?.[1]
    expect(['CONFIRM_WITH_CODE', 'CONFIRM_WITH_LINK']).toContain(option)
    expect(option).toBe('CONFIRM_WITH_CODE')
    expect(template).toMatch(/EmailSubject: .+/)
  })
})

// The demo dashboard is defined in template.yaml too. A body CloudWatch cannot parse is refused only at deploy time,
// and a log or query widget could put real content on screen in the demo, so both are checked here.
function dashboardBody(): { widgets: Array<{ type: string; properties: Record<string, unknown> }> } {
  const match = /DashboardBody: !Sub \|\n((?: {8}.*\n|\n)+)/.exec(template)
  if (!match?.[1]) throw new Error('DashboardBody block not found in template.yaml')
  const text = match[1]
    .split('\n')
    .map((line) => line.slice(8))
    .join('\n')
    .replace(/\$\{[^}]+\}/g, 'placeholder')
  return JSON.parse(text)
}

describe('demo dashboard in template.yaml', () => {
  it('is valid JSON made only of text and metric widgets', () => {
    const { widgets } = dashboardBody()
    expect(widgets.length).toBeGreaterThan(0)
    for (const widget of widgets) expect(['text', 'metric']).toContain(widget.type)
  })

  it('reads only Lambda and API Gateway metrics, never logs or a query', () => {
    const { widgets } = dashboardBody()
    const metricRows = widgets.flatMap((w) => (w.type === 'metric' ? (w.properties['metrics'] as unknown[][]) : []))
    expect(metricRows.length).toBeGreaterThan(0)
    for (const row of metricRows) expect(['AWS/Lambda', 'AWS/ApiGateway']).toContain(row[0])
    const body = JSON.stringify(widgets)
    expect(body).not.toMatch(/log|query|insights|SOURCE/i)
  })

  it('covers invocations, errors and latency', () => {
    const body = JSON.stringify(dashboardBody())
    for (const name of ['Invocations', 'Errors', 'Duration', 'Latency', '5xx']) expect(body).toContain(`"${name}"`)
  })
})
