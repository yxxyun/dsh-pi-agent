/**
 * Shared shapes for the Pi management page (Host half + remote contract).
 * The browser half repeats the small descriptor list in client.js because it
 * is loaded directly by DSH's Client module loader, not through tsc.
 */
export const THINKING_LEVELS = [
    'off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max',
];
const jsonParse = (value) => value;
const jsonCodec = {
    mode: 'strict',
    typeSymbol: 'dsh-pi-agent#Json',
    schema: { parse: jsonParse },
    create: () => ({ parse: jsonParse }),
};
export const PI_MANAGER_PACKAGE = 'dsh-pi-agent';
export const PI_MANAGER_NAMESPACE = 'piManager';
export const PI_MANAGER_REMOTE = {
    package: PI_MANAGER_PACKAGE,
    descriptors: [
        {
            id: `${PI_MANAGER_PACKAGE}#${PI_MANAGER_NAMESPACE}/read`,
            service: PI_MANAGER_NAMESPACE,
            namespace: PI_MANAGER_NAMESPACE,
            method: 'read',
            invocation: { kind: 'direct' },
            parameters: [],
            result: jsonCodec,
        },
        {
            id: `${PI_MANAGER_PACKAGE}#${PI_MANAGER_NAMESPACE}/readAll`,
            service: PI_MANAGER_NAMESPACE,
            namespace: PI_MANAGER_NAMESPACE,
            method: 'readAll',
            invocation: { kind: 'direct' },
            parameters: [],
            result: jsonCodec,
        },
        {
            id: `${PI_MANAGER_PACKAGE}#${PI_MANAGER_NAMESPACE}/execute`,
            service: PI_MANAGER_NAMESPACE,
            namespace: PI_MANAGER_NAMESPACE,
            method: 'execute',
            invocation: { kind: 'direct' },
            parameters: [{ name: 'input', wire: 'input', source: 'json', codec: jsonCodec }],
            result: jsonCodec,
        },
    ],
};
