
from rq import Worker, Queue
from lib.redis_conn import redis_conn

listen = ['audio']
queues = [Queue(name, connection=redis_conn) for name in listen]
worker = Worker(queues, connection=redis_conn)
worker.work()