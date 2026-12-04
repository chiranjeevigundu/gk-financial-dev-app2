import swaggerJsdoc from 'swagger-jsdoc';

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'GK Groups Financial API',
            version: '1.0.0',
            description: 'API documentation for GK Groups Financial Application',
            contact: {
                name: 'GK Groups Support',
                email: 'support@gkgroups.com',
            },
        },
        servers: [
            {
                url: 'http://localhost:3001/api',
                description: 'Development Server',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
        },
        security: [
            {
                bearerAuth: [],
            },
        ],
    },
    apis: ['./src/routes/*.ts'], // Path to the API docs
};

export const specs = swaggerJsdoc(options);
