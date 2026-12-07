module stage3_block (
    input clk,
    input rst_n,
    input start,
    input [3:0] addr,
    input [3:0] din,
    output reg [3:0] dout,
    output reg done,
    output reg error
);
    reg [3:0] storage [0:15];
    reg [15:0] valid_word;

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            valid_word <= 16'b0;
            dout <= 4'b0;
            done <= 1'b0;
            error <= 1'b0;
        end else begin
            done <= start;
            error <= start && !valid_word[addr];
            if (start) begin
                dout <= valid_word[addr] ? storage[addr] : 4'b0;
                storage[addr] <= din;
                valid_word[addr] <= 1'b1;
            end
        end
    end
endmodule
