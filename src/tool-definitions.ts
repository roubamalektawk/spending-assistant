import type { Tool } from './llm';
import { CATEGORIES } from './categorize-schema';
import { sumSpending, topMerchants, listTransactions, type Transaction } from './tools';

export const toolDefinitions: Tool[] = [
    {
        type: 'function',
        function: {
            name: 'sumSpending',
description: 'Calculate the total spending, optionally filtered by category, month and/or merchant.',            parameters: {
                type: 'object',
                properties: {
                    category: {
                        type: 'string',
                        enum: CATEGORIES,
                        description: `The category to filter by. One of: ${CATEGORIES.join(', ')}`,
                    },
                    month: {
                        type: 'string',
                        description: 'The month to filter by, in YYYY-MM format.',
                    },
                    merchant: {
                    type: 'string',
                    description: 'Part of the merchant name, e.g. "Uber"',
                    },
                },
                required: [],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'topMerchants',
            description: 'List the top merchants sorted by total spending.limit the number of merchants returned.',
            parameters: {
                type: 'object',
                properties: {
                    limit: {
                        type: 'number',
                        description: 'The maximum number of merchants to return.',
                    }
                },
                required: [],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'listTransactions',
            description: 'List transactions filtered by category, month, and/or merchant.',
            parameters: {
                type: 'object',
                properties: {
                    category: {
                        type: 'string',
                        enum: CATEGORIES,
                        description: `The category to filter by. One of: ${CATEGORIES.join(', ')}`,
                    },
                    month: {
                        type: 'string',
                        description: 'The month to filter by, in YYYY-MM format.',
                    },
                    merchant: {
                        type: 'string',
                        description: 'The merchant to filter by.',
                    },
                    limit: {
                        type: 'number',
                        description: 'The maximum number of transactions to return.',
                    }
                },
                required: [],
            },
        },
    }
];

export function runTool(toolName: string, args: Record<string, unknown>,trx: Transaction[]){
    switch(toolName){
        case 'sumSpending':
            return sumSpending(trx, args as { category?: string; month?: string ;merchant?: string });
        case 'topMerchants':
            return topMerchants(trx, args as { limit?: number });
        case 'listTransactions':
            return listTransactions(trx, args as { category?: string; month?: string; merchant?: string; limit?: number });
        default:
            throw new Error(`Unknown tool: ${toolName}`);
    }
} 
