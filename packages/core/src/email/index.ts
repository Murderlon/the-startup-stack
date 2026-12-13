import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'
import { Resource } from 'sst'

import { sendViaSequenzy } from './sequenzy'
import { sendAuthEmail } from './templates/auth'
import {
  sendSubscriptionErrorEmail,
  sendSubscriptionSuccessEmail,
} from './templates/subscription'

export type SendEmailOptions = {
  to: string | string[]
  subject: string
  html: string
  text?: string
}

export namespace Email {
  export const client = new SESv2Client()

  export const sendSubscriptionSuccess = sendSubscriptionSuccessEmail
  export const sendSubscriptionError = sendSubscriptionErrorEmail
  export const sendAuth = sendAuthEmail

  export const send = async (options: SendEmailOptions) => {
    const provider = process.env.EMAIL_PROVIDER?.toLowerCase()
    const sequenzyApiKey = process.env.SEQUENZY_API_KEY
    const useSequenzy = provider === 'sequenzy' || (!provider && Boolean(sequenzyApiKey))

    const { subject, to, html } = options
    if (useSequenzy) {
      if (!sequenzyApiKey) {
        throw new Error('SEQUENZY_API_KEY is required when EMAIL_PROVIDER=sequenzy')
      }
      const from = process.env.SEQUENZY_FROM || `test@${Resource.Email.sender}`
      await sendViaSequenzy(
        { from, to, subject, html },
        { apiKey: sequenzyApiKey, apiUrl: process.env.SEQUENZY_API_URL },
      )
      return
    }

    const from = `test@${Resource.Email.sender}`

    console.log('sending email', subject, from, to)
    try {
      await client.send(
        new SendEmailCommand({
          FromEmailAddress: from,
          Destination: {
            ToAddresses: Array.isArray(to) ? to : [to],
          },
          Content: {
            Simple: {
              Subject: { Data: subject },
              Body: { Html: { Data: html } },
            },
          },
        }),
      )
    } catch (error) {
      console.error(error)
      throw error
    }
  }
}
