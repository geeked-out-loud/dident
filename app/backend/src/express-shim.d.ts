declare module "express" {
  type NextFunction = (err?: unknown) => void;

  interface Request<TParams = unknown, TResBody = unknown, TReqBody = unknown> {
    params: TParams;
    body: TReqBody;
    headers: Record<string, string | undefined>;
    query: Record<string, string | string[] | undefined>;
    url: string;
  }

  interface Response {
    status(code: number): Response;
    json(body: unknown): Response;
    send(body: string): Response;
    type(contentType: string): Response;
  }

  type RequestHandler = (
    req: Request,
    res: Response,
    next?: NextFunction
  ) => void | Promise<void>;

  interface Server {
    address(): { port: number } | string | null;
    close(cb?: (err?: Error) => void): void;
  }

  interface Express {
    use(...handlers: RequestHandler[]): void;
    use(path: string, ...handlers: RequestHandler[]): void;
    post(path: string, ...handlers: RequestHandler[]): void;
    get(path: string, ...handlers: RequestHandler[]): void;
    listen(port: number, callback?: () => void): Server;
  }

  interface ExpressFactory {
    (): Express;
    json(): RequestHandler;
    static(root: string): RequestHandler;
  }

  const express: ExpressFactory;
  export default express;
  export type { Express, Request, Response, RequestHandler, NextFunction, Server };
}
