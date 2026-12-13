import { useState, useEffect } from "react";
import { fetchTickets } from "../services/TicketService";
import type { PaginatedTicket } from "../types/ticket";
import { TicketHeader } from "../components/tickets/TicketHeader";
import { TicketTable } from "../components/tickets/TicketTable";
import "./css/tickets.css";
import { Pagination } from "../components/common/Pagination";
import { LoadingSpinner } from "../components/common/loadingSpinner/LoadingSpinner";

export const Tickets = () => {
  const [page, setPage] = useState(1);
  // const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState<PaginatedTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    
    const loadData = async () => {
      try {
        setError(null);
        // setLoading(true);
        setIsLoading(true);
        const data = await fetchTickets(page, 20);
        setTicket(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        // setLoading(false);
        setIsLoading(false);
      }
    };

    loadData();
  }, [page]);

  const handleEdit = (id: number) => {
    console.log("Edit ticket:", id);
  };

  return (
    <div className="tickets-page">
      <TicketHeader total={ticket?.total ?? 0} />
      {isLoading && <LoadingSpinner message="Loading tickets..." />}

      <TicketTable
        tickets={ticket?.items ?? []}
        loading={isLoading}
        error={error}
        onEdit={handleEdit}
      />

      <Pagination
        currentPage={page}
        totalPages={ticket?.total_pages ?? 0}
        onPageChange={setPage}
      ></Pagination>
    </div>
  );
};
